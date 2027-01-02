// AI-step output checks for AutoFlow (evals pillar).
//
// Why this exists: an "ai" step in a workflow returns whatever the
// model felt like returning — prose around JSON, a missing field, a
// category outside the allowed list. Passing that straight into the
// next step (an API call, a CRM update) turns a model hiccup into bad
// data. These pure checks sit between the AI handler and the rest of
// the run: extract the JSON object, validate it against the step's
// declared shape, and decide retry-or-fail with a bounded budget.
//
// Spec shape (declared per step):
//   { required: ['category', 'score'],
//     fields: { category: { type: 'string', enum: ['hot','warm','cold'] },
//               score:    { type: 'number', min: 0, max: 100 },
//               summary:  { type: 'string', maxLength: 280 },
//               tags:     { type: 'array', items: 'string' } } }
//
// Honest limit: this validates shape, not truth. A well-formed wrong
// answer still passes; golden-example scoring of answer quality is a
// separate eval, and human approval stays for consequential actions.

export const MAX_AI_STEP_ATTEMPTS = 2;

// Models love wrapping JSON in prose or code fences. Take the first
// balanced {...} object; return null when there is none.
export function extractJsonObject(text) {
  if (text && typeof text === 'object' && !Array.isArray(text)) return text;
  if (typeof text !== 'string') return null;
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function typeOf(value) {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
}

// Returns { ok, value, errors } — value is the parsed object when the
// JSON could be extracted at all, so callers can log what arrived.
export function validateAiStepOutput(output, spec = {}) {
  const value = extractJsonObject(output);
  if (!value) {
    return { ok: false, value: null, errors: ['AI output contained no JSON object.'] };
  }
  const errors = [];
  for (const field of spec.required || []) {
    if (value[field] === undefined || value[field] === null || value[field] === '') {
      errors.push(`Missing required field: ${field}.`);
    }
  }
  for (const [field, rule] of Object.entries(spec.fields || {})) {
    const actual = value[field];
    if (actual === undefined || actual === null) continue;
    if (rule.type && typeOf(actual) !== rule.type) {
      errors.push(`Field ${field} must be ${rule.type}, got ${typeOf(actual)}.`);
      continue;
    }
    if (rule.enum && !rule.enum.includes(actual)) {
      errors.push(`Field ${field} must be one of ${rule.enum.join('/')}, got ${JSON.stringify(actual)}.`);
    }
    if (rule.type === 'string' && rule.maxLength && actual.length > rule.maxLength) {
      errors.push(`Field ${field} is longer than ${rule.maxLength} characters.`);
    }
    if (rule.type === 'number') {
      if (rule.min !== undefined && actual < rule.min) errors.push(`Field ${field} is below ${rule.min}.`);
      if (rule.max !== undefined && actual > rule.max) errors.push(`Field ${field} is above ${rule.max}.`);
    }
    if (rule.type === 'array' && rule.items) {
      if (actual.some((item) => typeOf(item) !== rule.items)) {
        errors.push(`Field ${field} must contain only ${rule.items} items.`);
      }
    }
  }
  return { ok: errors.length === 0, value, errors };
}

// One repair retry with the errors fed back to the model is usually
// enough; beyond that the run fails honestly instead of looping.
export function shouldRetryAiStep(attempt, validation) {
  if (validation?.ok) return false;
  return Math.max(1, Number(attempt) || 1) < MAX_AI_STEP_ATTEMPTS;
}
