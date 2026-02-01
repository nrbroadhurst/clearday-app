import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from server/.env
dotenv.config({ path: join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize OpenAI client
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Schedule generation endpoint
app.post('/api/schedule', async (req, res) => {
  try {
    const { tasks } = req.body;

    if (!tasks || !Array.isArray(tasks)) {
      return res.status(400).json({ error: 'Tasks array is required' });
    }

    // Build energy-sorted layout from tasks
    const energySortedLayout = {
      low_energy: [],
      medium_energy: [],
      high_energy: []
    };

    // Map energy levels to intensity
    const energyToIntensity = {
      'Low': 'light',
      'Medium': 'medium',
      'High': 'deep'
    };

    tasks.forEach(task => {
      const energy = task.energy || 'Medium';
      const intensity = energyToIntensity[energy] || 'medium';
      const normalizedEnergy = energy.toLowerCase();

      const taskBlock = {
        id: task.id || `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: task.name || 'Untitled task',
        duration_minutes: 25,
        intensity: intensity,
        supportive_note: null,
        is_break: false,
        status: 'pending'
      };

      // Sort into appropriate energy category
      if (normalizedEnergy === 'low') {
        energySortedLayout.low_energy.push(taskBlock);
      } else if (normalizedEnergy === 'high') {
        energySortedLayout.high_energy.push(taskBlock);
      } else {
        energySortedLayout.medium_energy.push(taskBlock);
      }
    });

    console.log('[Server] Generated schedule layout:', {
      low: energySortedLayout.low_energy.length,
      medium: energySortedLayout.medium_energy.length,
      high: energySortedLayout.high_energy.length
    });

    res.json(energySortedLayout);
  } catch (error) {
    console.error('[Server] Error in /api/schedule:', {
      message: error.message,
      stack: error.stack
    });
    return res.status(500).json({ error: 'Failed to generate schedule layout' });
  }
});

// Task breakdown endpoint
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
              order: { type: 'number' }
            },
            required: ['id', 'name', 'energy', 'duration_minutes', 'status', 'parent_id', 'order']
          }
        }
      },
      required: ['parent_task_id', 'subtasks']
    };

    let completion;
    try {
      completion = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'task_breakdown',
            schema: responseSchema
          }
        },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      });
    } catch (apiError) {
      console.error('[Server] LLM API error in task breakdown:', {
        message: apiError.message,
        status: apiError.status,
        code: apiError.code
      });
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      console.error('[Server] Error: No content in LLM response for task breakdown');
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
      // Ensure parent_task_id matches and add parent_id/order to subtasks
      parsed.parent_task_id = task_id;
      if (parsed.subtasks && Array.isArray(parsed.subtasks)) {
        parsed.subtasks = parsed.subtasks.map((subtask, index) => ({
          ...subtask,
          parent_id: task_id,
          order: subtask.order !== undefined ? subtask.order : index,
          status: subtask.status || 'pending'
        }));
      }
    } catch (parseError) {
      console.error('[Server] JSON parse error in task breakdown:', {
        message: parseError.message,
        content: content.substring(0, 500)
      });
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    console.log('[Server] Task breakdown response received');

    res.json(parsed);
  } catch (error) {
    console.error('[Server] Unexpected error in /api/task-breakdown:', {
      message: error.message,
      stack: error.stack
    });
    return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
  }
});

// LLM invocation endpoint
app.post('/api/invoke-llm', async (req, res) => {
  try {
    const { prompt, response_json_schema } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    if (!response_json_schema) {
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    // Check API key but don't expose configuration details in response
    if (!process.env.OPENAI_API_KEY) {
      console.error('[Server] ERROR: OPENAI_API_KEY is missing. Please set it in server/.env file.');
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    console.log('[Server] Invoking LLM with schema:', JSON.stringify(response_json_schema, null, 2));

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
                      status: { type: 'string' }
                    },
                    required: ['id', 'name', 'duration_minutes', 'intensity', 'is_break', 'status']
                  }
                }
              },
              required: ['blocks']
            }
          }
        },
        messages: [
          { role: 'system', content: 'You are a planner AI that outputs JSON only.' },
          { role: 'user', content: prompt }
        ]
      });
    } catch (apiError) {
      // Log full API error details for debugging
      console.error('[Server] LLM API error:', {
        message: apiError.message,
        status: apiError.status,
        code: apiError.code,
        type: apiError.type,
        stack: apiError.stack,
      });
      
      // Detect quota errors specifically, but return same generic message
      if (apiError.code === 'insufficient_quota') {
        console.error('[Server] Quota error detected - planner service unavailable');
      }
      
      // Return generic error message for all API errors (quota, rate limits, network, etc.)
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      console.error('[Server] Error: No content in LLM response', { completion });
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (parseError) {
      // Log JSON parsing error with full details
      console.error('[Server] JSON parse error:', {
        message: parseError.message,
        content: content.substring(0, 500), // Log first 500 chars for debugging
        stack: parseError.stack,
      });
      return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
    }

    console.log('[Server] LLM response received');

    res.json(parsed);
  } catch (error) {
    // Catch-all for any unexpected errors
    console.error('[Server] Unexpected error in /api/invoke-llm:', {
      message: error.message,
      name: error.name,
      stack: error.stack,
      body: req.body ? { promptLength: req.body.prompt?.length, hasSchema: !!req.body.response_json_schema } : null,
    });
    // Always return valid JSON with generic error message
    return res.status(400).json({ error: 'The planner is temporarily unavailable. Please try again shortly.' });
  }
});

// In-memory task store (for demo - replace with DB in production)
const tasksStore = new Map();

// PATCH /api/tasks/:id - Update task status and check parent completion
app.patch('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, checkParent } = req.body;

    console.log('[Server] PATCH /api/tasks/:id', { id, body: req.body });

    if (!status || !['pending', 'completed', 'done', 'in_progress'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be pending, completed, done, or in_progress.' });
    }

    // Normalize status: 'done' -> 'completed' for consistency
    const normalizedStatus = status === 'done' ? 'completed' : status;

    // In a real app, this would query a database
    // For now, we'll work with the blocks array sent from frontend
    // The frontend will send the full updated task, and we'll validate parent completion
    
    // If checkParent is true and task has parent_id, check siblings
    // Note: Since we don't have a DB, we'll return the task and let frontend handle parent logic
    // In production, you'd query: SELECT COUNT(*) FROM tasks WHERE parent_id = :parent_id AND status != 'completed'
    
    const response = {
      task: {
        id,
        status: normalizedStatus,
        ...req.body
      },
      parent: null
    };

    // If checkParent is requested and task has parent_id, return instruction to check parent
    if (checkParent && req.body.parent_id) {
      response.checkParent = true;
      response.parentId = req.body.parent_id;
    }

    res.json(response);
  } catch (error) {
    console.error('[Server] Error in PATCH /api/tasks/:id:', {
      message: error.message,
      stack: error.stack
    });
    return res.status(500).json({ error: 'Failed to update task status.' });
  }
});

app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
  if (!process.env.OPENAI_API_KEY) {
    console.error('[Server] ERROR: OPENAI_API_KEY is missing!');
    console.error('[Server] Please create server/.env file with: OPENAI_API_KEY=your-key-here');
    console.error('[Server] The server will start but LLM requests will fail.');
  } else {
    console.log('[Server] OpenAI API key loaded successfully');
    // Verify key is loaded (without logging the actual key)
    console.log(`[Server] API key configured (${process.env.OPENAI_API_KEY.length} characters)`);
  }
});
