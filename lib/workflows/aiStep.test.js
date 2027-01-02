import { describe, expect, it } from 'vitest';
import { extractJsonObject, shouldRetryAiStep, validateAiStepOutput } from './aiStep.js';

const spec = {
  required: ['category', 'score'],
  fields: {
    category: { type: 'string', enum: ['hot', 'warm', 'cold'] },
    score: { type: 'number', min: 0, max: 100 },
    summary: { type: 'string', maxLength: 10 },
    tags: { type: 'array', items: 'string' },
  },
};

describe('extractJsonObject', () => {
  it('parses plain JSON', () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
  });
  it('finds JSON inside prose and code fences', () => {
    expect(extractJsonObject('Here you go:\n```json\n{"a":2}\n```')).toEqual({ a: 2 });
  });
  it('ignores braces inside strings', () => {
    expect(extractJsonObject('{"note":"use {curly} braces"}')).toEqual({ note: 'use {curly} braces' });
  });
  it('returns null for prose with no JSON', () => {
    expect(extractJsonObject('I cannot help with that.')).toBeNull();
  });
  it('passes objects through', () => {
    expect(extractJsonObject({ a: 1 })).toEqual({ a: 1 });
  });
});

describe('validateAiStepOutput', () => {
  it('accepts a well-formed answer', () => {
    const result = validateAiStepOutput('{"category":"hot","score":91,"tags":["vip"]}', spec);
    expect(result.ok).toBe(true);
  });
  it('flags a missing required field', () => {
    const result = validateAiStepOutput('{"score":50}', spec);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain('category');
  });
  it('flags a category outside the enum', () => {
    expect(validateAiStepOutput('{"category":"lukewarm","score":50}', spec).ok).toBe(false);
  });
  it('flags an out-of-range score and wrong types', () => {
    expect(validateAiStepOutput('{"category":"hot","score":900}', spec).ok).toBe(false);
    expect(validateAiStepOutput('{"category":"hot","score":"high"}', spec).ok).toBe(false);
  });
  it('flags overlong strings and bad array items', () => {
    expect(validateAiStepOutput('{"category":"hot","score":1,"summary":"far too long text"}', spec).ok).toBe(false);
    expect(validateAiStepOutput('{"category":"hot","score":1,"tags":[42]}', spec).ok).toBe(false);
  });
  it('no JSON at all is one clear error', () => {
    expect(validateAiStepOutput('nope', spec).errors).toEqual(['AI output contained no JSON object.']);
  });
});

describe('shouldRetryAiStep', () => {
  it('retries once, then fails honestly', () => {
    expect(shouldRetryAiStep(1, { ok: false })).toBe(true);
    expect(shouldRetryAiStep(2, { ok: false })).toBe(false);
    expect(shouldRetryAiStep(1, { ok: true })).toBe(false);
  });
});
