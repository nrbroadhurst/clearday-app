const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const OpenAI = require('openai');
const { extractTasksFromText } = require('./extract.js');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

function parseAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw || !raw.trim()) return null;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const allowedList = parseAllowedOrigins();
if (allowedList && allowedList.length > 0) {
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const ok = allowedList.some((allowed) => {
          if (allowed === origin) return true;
          if (
            allowed.includes('*.vercel.app') &&
            /^https:\/\/.+\.vercel\.app$/i.test(origin)
          ) {
            return true;
          }
          return false;
        });
        if (ok) return callback(null, true);
        return callback(null, false);
      },
    })
  );
} else {
  app.use(cors());
}

app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

function normalizeTaskItem(item) {
  if (typeof item === 'string') {
    return { text: item.trim(), confidence: 0.85 };
  }
  if (item && typeof item === 'object' && typeof item.text === 'string') {
    const c =
      typeof item.confidence === 'number' && !Number.isNaN(item.confidence)
        ? Math.min(1, Math.max(0, item.confidence))
        : 0.8;
    return { text: item.text.trim(), confidence: c };
  }
  return null;
}

function normalizeTasksArray(arr) {
  if (!Array.isArray(arr)) return null;
  const out = [];
  for (const el of arr) {
    const n = normalizeTaskItem(el);
    if (n && n.text) out.push(n);
  }
  return out.length ? out : null;
}

function stripJsonFromMarkdown(text) {
  if (!text) return text;
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (m) return m[1].trim();
  return text.trim();
}

async function callGeminiForTasks(userText) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;

  const instruction = `Extract actionable tasks from the user's notes. Reply with ONLY valid JSON (no markdown fences): a JSON array of objects, each with "text" (string, concise task) and "confidence" (number from 0 to 1).\n\nUser notes:\n${userText}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: instruction }] }],
      generationConfig: { temperature: 0.25 },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || res.statusText || 'Gemini request failed';
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const part =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ||
    data?.candidates?.[0]?.content?.parts?.[0];
  const rawOut = typeof part === 'string' ? part : part?.text || '';
  const cleaned = stripJsonFromMarkdown(rawOut);

  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      const normalized = normalizeTasksArray(parsed);
      if (normalized) return { tasks: normalized, rawFallback: null };
    }
    if (parsed && Array.isArray(parsed.tasks)) {
      const normalized = normalizeTasksArray(parsed.tasks);
      if (normalized) return { tasks: normalized, rawFallback: null };
    }
  } catch {
    /* try fallback */
  }

  return { tasks: null, rawFallback: cleaned || rawOut };
}

app.post('/api/invoke-llm', async (req, res) => {
  try {
    const text = req.body?.text;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }

    if (process.env.GEMINI_API_KEY) {
      try {
        const { tasks: geminiTasks, rawFallback } = await callGeminiForTasks(text);
        if (geminiTasks && geminiTasks.length) {
          return res.json({ tasks: geminiTasks, source: 'gemini' });
        }
        const fromText = extractTasksFromText(rawFallback || text);
        return res.json({ tasks: fromText, source: 'gemini' });
      } catch (e) {
        console.error('[Server] Gemini error, using local NLP:', e.message);
        const tasks = extractTasksFromText(text);
        return res.json({ tasks, source: 'local-nlp' });
      }
    }

    const tasks = extractTasksFromText(text);
    return res.json({ tasks, source: 'local-nlp' });
  } catch (error) {
    console.error('[Server] /api/invoke-llm:', error);
    return res.status(500).json({ error: 'Failed to process text' });
  }
});

app.post('/api/schedule-blocks', async (req, res) => {
  try {
    const { prompt, response_json_schema } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    if (!response_json_schema) {
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    if (!process.env.OPENAI_API_KEY) {
      console.error('[Server] ERROR: OPENAI_API_KEY is missing.');
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    let completion;
    try {
      completion = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'schedule',
            schema: {
              type: 'object',
              properties: {
                blocks: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      name: { type: 'string' },
                      duration_minutes: { type: 'number' },
                      intensity: { type: 'string' },
                      supportive_note: { type: 'string' },
                      is_break: { type: 'boolean' },
                      status: { type: 'string' },
                    },
                    required: ['id', 'name', 'duration_minutes', 'intensity', 'is_break', 'status'],
                  },
                },
              },
              required: ['blocks'],
            },
          },
        },
        messages: [
          { role: 'system', content: 'You are a planner AI that outputs JSON only.' },
          { role: 'user', content: prompt },
        ],
      });
    } catch (apiError) {
      console.error('[Server] LLM API error (schedule-blocks):', apiError.message);
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (parseError) {
      console.error('[Server] JSON parse error (schedule-blocks):', parseError.message);
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    return res.json(parsed);
  } catch (error) {
    console.error('[Server] /api/schedule-blocks:', error);
    return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
  }
});

app.post('/api/schedule', async (req, res) => {
  try {
    const { tasks } = req.body;

    if (!tasks || !Array.isArray(tasks)) {
      return res.status(400).json({ error: 'Tasks array is required' });
    }

    const energySortedLayout = {
      low_energy: [],
      medium_energy: [],
      high_energy: [],
    };

    const energyToIntensity = {
      Low: 'light',
      Medium: 'medium',
      High: 'deep',
    };

    tasks.forEach((task) => {
      const energy = task.energy || 'Medium';
      const intensity = energyToIntensity[energy] || 'medium';
      const normalizedEnergy = energy.toLowerCase();

      const taskBlock = {
        id: task.id || `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: task.name || 'Untitled task',
        duration_minutes: 25,
        intensity,
        supportive_note: null,
        is_break: false,
        status: 'pending',
      };

      if (normalizedEnergy === 'low') {
        energySortedLayout.low_energy.push(taskBlock);
      } else if (normalizedEnergy === 'high') {
        energySortedLayout.high_energy.push(taskBlock);
      } else {
        energySortedLayout.medium_energy.push(taskBlock);
      }
    });

    res.json(energySortedLayout);
  } catch (error) {
    console.error('[Server] Error in /api/schedule:', error);
    return res.status(500).json({ error: 'Failed to generate schedule layout' });
  }
});

app.post('/api/task-breakdown', async (req, res) => {
  try {
    const { mode, task_id, task_name, energy } = req.body;

    if (mode !== 'breakdown') {
      return res.status(400).json({ error: 'Invalid mode. Expected "breakdown".' });
    }

    if (!task_id || !task_name || !energy) {
      return res.status(400).json({ error: 'task_id, task_name, and energy are required.' });
    }

    if (!process.env.OPENAI_API_KEY) {
      console.error('[Server] ERROR: OPENAI_API_KEY is missing.');
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    const systemPrompt = `You are a gentle, supportive AI assistant helping a neurodivergent professional break tasks into manageable steps.

### Step 5 — Optional Subtask Breakdown
Users may request help breaking a task into smaller steps from the schedule screen.

When asked to break a task down, generate 3–6 clear, actionable subtasks.
Keep them small, simple, and low‑activation. Avoid overwhelming detail.

Each subtask must be formatted as:
{
  "id": string,
  "name": string,
  "energy": "Low" | "Medium" | "High",
  "duration_minutes": number,
  "status": "pending"
}

### Subtask Rules
- Default energy level = parent task's energy level.
- Default duration = 10–15 minutes unless the user specifies otherwise.
- Subtasks should be sequential and achievable.
- If the user expresses overwhelm, generate especially gentle, low‑activation steps.
- Never exceed 6 subtasks.

### Tone
Be gentle, validating, and supportive. Reduce overwhelm, not increase it.`;

    const userPrompt = `Break this task into 3-6 manageable subtasks:

Task: "${task_name}"
Energy Level: ${energy}

Generate clear, actionable subtasks that feel achievable. Keep them simple and low-pressure.`;

    const responseSchema = {
      type: 'object',
      properties: {
        parent_task_id: { type: 'string' },
        subtasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              energy: { type: 'string', enum: ['Low', 'Medium', 'High'] },
              duration_minutes: { type: 'number' },
              status: { type: 'string', enum: ['pending', 'in_progress', 'done'] },
              parent_id: { type: ['string', 'null'] },
              order: { type: 'number' },
            },
            required: ['id', 'name', 'energy', 'duration_minutes', 'status', 'parent_id', 'order'],
          },
        },
      },
      required: ['parent_task_id', 'subtasks'],
    };

    let completion;
    try {
      completion = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'task_breakdown',
            schema: responseSchema,
          },
        },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });
    } catch (apiError) {
      console.error('[Server] LLM API error in task breakdown:', apiError.message);
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
      parsed.parent_task_id = task_id;
      if (parsed.subtasks && Array.isArray(parsed.subtasks)) {
        parsed.subtasks = parsed.subtasks.map((subtask, index) => ({
          ...subtask,
          parent_id: task_id,
          order: subtask.order !== undefined ? subtask.order : index,
          status: subtask.status || 'pending',
        }));
      }
    } catch (parseError) {
      console.error('[Server] JSON parse error in task breakdown:', parseError.message);
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    res.json(parsed);
  } catch (error) {
    console.error('[Server] Unexpected error in /api/task-breakdown:', error);
    return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
  }
});

app.patch('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, checkParent } = req.body;

    if (!status || !['pending', 'completed', 'done', 'in_progress'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be pending, completed, done, or in_progress.' });
    }

    const normalizedStatus = status === 'done' ? 'completed' : status;

    const response = {
      task: {
        id,
        status: normalizedStatus,
        ...req.body,
      },
      parent: null,
    };

    if (checkParent && req.body.parent_id) {
      response.checkParent = true;
      response.parentId = req.body.parent_id;
    }

    res.json(response);
  } catch (error) {
    console.error('[Server] Error in PATCH /api/tasks/:id:', error);
    return res.status(500).json({ error: 'Failed to update task status.' });
  }
});

const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    const indexFile = path.join(distPath, 'index.html');
    if (!fs.existsSync(indexFile)) return next();
    res.sendFile(indexFile, (err) => {
      if (err) next();
    });
  });
}

app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
  if (!process.env.OPENAI_API_KEY) {
    console.warn('[Server] OPENAI_API_KEY not set — schedule-blocks and task-breakdown will fail.');
  }
  if (!process.env.GEMINI_API_KEY) {
    console.log('[Server] GEMINI_API_KEY not set — /api/invoke-llm uses local NLP only.');
  }
});
