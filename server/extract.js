const { split } = require('sentence-splitter');
const nlp = require('compromise');

/**
 * Lightweight sentence split + heuristic extraction of actionable items.
 * @param {string} text
 * @returns {Array<{ text: string, confidence: number }>}
 */
function extractTasksFromText(text) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    return [];
  }

  const trimmed = text.trim();
  let nodes;
  try {
    nodes = split(trimmed);
  } catch {
    return [{ text: trimmed, confidence: 0.35 }];
  }

  const results = [];
  for (const node of nodes) {
    if (node.type !== 'Sentence') continue;
    const raw = (node.raw || '').trim();
    if (raw.length < 4) continue;

    const doc = nlp(raw);
    const hasVerb = doc.verbs().length > 0;
    const imperative =
      /^(please\s+)?(don't|do|remember|make sure|call|email|write|finish|start|buy|pay|schedule|send|book|clean|wash|take|go|pick|drop)\b/i.test(
        raw
      );
    const modal = /\b(need to|have to|must|should|got to|gotta)\b/i.test(raw);

    if (hasVerb || imperative || modal) {
      let confidence = 0.55;
      if (hasVerb && (imperative || modal)) confidence = 0.88;
      else if (hasVerb) confidence = 0.78;
      else if (imperative || modal) confidence = 0.68;
      results.push({ text: raw, confidence });
    }
  }

  if (results.length === 0) {
    return [{ text: trimmed, confidence: 0.4 }];
  }

  return results;
}

module.exports = { extractTasksFromText };
