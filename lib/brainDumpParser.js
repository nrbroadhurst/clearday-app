/**
 * Brain Dump Parser for Neurodivergent-Friendly Task Planning
 * 
 * Takes raw brain dump text and generates:
 * 1. Task Review List (for Task Review & Energy Check-In page)
 * 2. Energy-Sorted Layout (for backend schedule page)
 */

/**
 * Parse brain dump into structured tasks with energy levels
 * @param {string} brainDump - Raw user input text
 * @param {Function} invokeLLM - Function to call LLM API (appClient.integrations.Core.InvokeLLM)
 * @returns {Promise<{taskReviewList: Array, energySortedLayout: Object}>}
 */
export async function parseBrainDump(brainDump, invokeLLM) {
  if (!brainDump || !brainDump.trim()) {
    throw new Error('Brain dump text is required');
  }

  const prompt = `You are a neurodivergent-friendly task planner. Your job is to take a user's raw brain dump and generate structured tasks, assign energy levels, and prepare two outputs for the app.

### Step 1 — Parse the brain dump
Extract clear, actionable, standalone tasks. Keep them concise and emotionally neutral.

### Step 2 — Assign energy levels
For each task, assign one of:
- Low (easy, low activation)
- Medium (requires some focus)
- High (requires strong activation or emotional energy)

If uncertain, default to Medium.

### Step 3 — Output A: Task Review List
This is used by the Task Review & Energy Check-In page.

Return an array of:
{
  "id": string,
  "name": string,
  "energy": "Low" | "Medium" | "High"
}

### Step 4 — Output B: Energy-Sorted Layout
This is used by the backend schedule page.

Sort tasks into:
- low_energy (red zone, top third)
- medium_energy (yellow zone, middle third)
- high_energy (green zone, bottom third)

Each task should be formatted as:
{
  "id": string,
  "name": string,
  "duration_minutes": number,        // default 25
  "intensity": "Light" | "Medium" | "Deep", // based on energy
  "supportive_note": string | null,
  "is_break": false,
  "status": "pending"
}

### Intensity mapping
- Low energy → Light
- Medium energy → Medium
- High energy → Deep

### Tone
Be gentle, validating, and clear. Respect cognitive load. Never overwhelm.

---

User's brain dump:
"${brainDump}"

Return a JSON object with this exact structure:
{
  "taskReviewList": [
    {
      "id": "task-1",
      "name": "Task name",
      "energy": "Low"
    }
  ],
  "energySortedLayout": {
    "low_energy": [
      {
        "id": "task-1",
        "name": "Task name",
        "duration_minutes": 25,
        "intensity": "Light",
        "supportive_note": "Encouraging message or null",
        "is_break": false,
        "status": "pending"
      }
    ],
    "medium_energy": [],
    "high_energy": []
  }
}`;

  const response = await invokeLLM({
    prompt,
    response_json_schema: {
      type: "object",
      properties: {
        taskReviewList: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              name: { type: "string" },
              energy: { 
                type: "string",
                enum: ["Low", "Medium", "High"]
              }
            },
            required: ["id", "name", "energy"]
          }
        },
        energySortedLayout: {
          type: "object",
          properties: {
            low_energy: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  duration_minutes: { type: "number" },
                  intensity: {
                    type: "string",
                    enum: ["Light", "Medium", "Deep"]
                  },
                  supportive_note: { 
                    type: ["string", "null"]
                  },
                  is_break: { type: "boolean" },
                  status: { type: "string" }
                },
                required: ["id", "name", "duration_minutes", "intensity", "is_break", "status"]
              }
            },
            medium_energy: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  duration_minutes: { type: "number" },
                  intensity: {
                    type: "string",
                    enum: ["Light", "Medium", "Deep"]
                  },
                  supportive_note: { 
                    type: ["string", "null"]
                  },
                  is_break: { type: "boolean" },
                  status: { type: "string" }
                },
                required: ["id", "name", "duration_minutes", "intensity", "is_break", "status"]
              }
            },
            high_energy: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  duration_minutes: { type: "number" },
                  intensity: {
                    type: "string",
                    enum: ["Light", "Medium", "Deep"]
                  },
                  supportive_note: { 
                    type: ["string", "null"]
                  },
                  is_break: { type: "boolean" },
                  status: { type: "string" }
                },
                required: ["id", "name", "duration_minutes", "intensity", "is_break", "status"]
              }
            }
          },
          required: ["low_energy", "medium_energy", "high_energy"]
        }
      },
      required: ["taskReviewList", "energySortedLayout"]
    }
  });

  // Validate and normalize the response
  if (!response.taskReviewList || !Array.isArray(response.taskReviewList)) {
    throw new Error('Invalid response: taskReviewList must be an array');
  }

  if (!response.energySortedLayout || 
      !response.energySortedLayout.low_energy ||
      !response.energySortedLayout.medium_energy ||
      !response.energySortedLayout.high_energy) {
    throw new Error('Invalid response: energySortedLayout must have low_energy, medium_energy, and high_energy arrays');
  }

  // Ensure all tasks have default values where needed
  // Normalize intensity to lowercase to match schema
  const normalizeTask = (task) => {
    let intensity = task.intensity || 'medium';
    // Convert to lowercase to match Schedule schema
    if (typeof intensity === 'string') {
      intensity = intensity.toLowerCase();
    }
    
    return {
      ...task,
      duration_minutes: task.duration_minutes || 25,
      intensity: intensity,
      supportive_note: task.supportive_note || null,
      is_break: task.is_break || false,
      status: task.status || 'pending'
    };
  };

  // Normalize all tasks in energySortedLayout
  const normalizedLayout = {
    low_energy: (response.energySortedLayout.low_energy || []).map(normalizeTask),
    medium_energy: (response.energySortedLayout.medium_energy || []).map(normalizeTask),
    high_energy: (response.energySortedLayout.high_energy || []).map(normalizeTask)
  };

  return {
    taskReviewList: response.taskReviewList,
    energySortedLayout: normalizedLayout
  };
}
