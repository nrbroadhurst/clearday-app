/**
 * Brain Dump Parser for Neurodivergent-Friendly Task Planning
 *
 * Uses server /api/invoke-llm ({ text } → { tasks, source }) then maps into
 * taskReviewList + energySortedLayout for the app.
 */

function inferEnergyFromText(taskText) {
  const t = String(taskText).toLowerCase();
  if (/\b(overwhelm|anxious|hard|difficult|exhaust|dread|stress|heavy)\b/.test(t)) {
    return 'High';
  }
  if (/\b(quick|easy|simple|brief|low key|small|tiny|minute|light)\b/.test(t)) {
    return 'Low';
  }
  return 'Medium';
}

function taskReviewToLayoutItem(task) {
  const intensityMap = { Low: 'light', Medium: 'medium', High: 'deep' };
  return {
    id: task.id,
    name: task.name,
    duration_minutes: 25,
    intensity: intensityMap[task.energy] || 'medium',
    supportive_note: null,
    is_break: false,
    status: 'pending',
  };
}

/**
 * @param {string} brainDump - Raw user input text
 * @param {Function} invokeLLM - appClient.integrations.Core.InvokeLLM ({ text }) → { tasks, source }
 * @returns {Promise<{taskReviewList: Array, energySortedLayout: Object}>}
 */
export async function parseBrainDump(brainDump, invokeLLM) {
  if (!brainDump || !brainDump.trim()) {
    throw new Error('Brain dump text is required');
  }

  const result = await invokeLLM({ text: brainDump });

  if (!result.tasks || !Array.isArray(result.tasks)) {
    throw new Error('Invalid response: tasks must be an array');
  }

  const baseId = Date.now();
  const taskReviewList = result.tasks.map((t, i) => ({
    id: `task-${baseId}-${i}-${Math.random().toString(36).slice(2, 8)}`,
    name: t.text,
    energy: inferEnergyFromText(t.text),
  }));

  const energySortedLayout = {
    low_energy: [],
    medium_energy: [],
    high_energy: [],
  };

  taskReviewList.forEach((task) => {
    const block = taskReviewToLayoutItem(task);
    if (task.energy === 'Low') {
      energySortedLayout.low_energy.push(block);
    } else if (task.energy === 'High') {
      energySortedLayout.high_energy.push(block);
    } else {
      energySortedLayout.medium_energy.push(block);
    }
  });

  const normalizeTask = (task) => {
    let intensity = task.intensity || 'medium';
    if (typeof intensity === 'string') {
      intensity = intensity.toLowerCase();
    }
    return {
      ...task,
      duration_minutes: task.duration_minutes || 25,
      intensity,
      supportive_note: task.supportive_note || null,
      is_break: task.is_break || false,
      status: task.status || 'pending',
    };
  };

  const normalizedLayout = {
    low_energy: energySortedLayout.low_energy.map(normalizeTask),
    medium_energy: energySortedLayout.medium_energy.map(normalizeTask),
    high_energy: energySortedLayout.high_energy.map(normalizeTask),
  };

  return {
    taskReviewList,
    energySortedLayout: normalizedLayout,
  };
}
