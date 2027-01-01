// Pure workflow-runner core for AutoFlow (automation flagship, slice 1).
//
// Why this exists: AutoFlow today monitors workflows — it shows status,
// runs, and success rates, but nothing actually runs. The flagship plan
// is webhook trigger -> steps -> run log -> retry on failure -> alert.
// This module is the runner core that the webhook route will call: it
// executes a step list in order, records a plain run log, retries a
// failing step a bounded number of times, and stops honestly instead of
// pretending later steps ran.
//
// Step shape: { id, type, ... } where type is one of:
// - "condition": { field, equals } — compares input[field] (dotted paths
//   allowed, e.g. "lead.stage") with equals. False means every later
//   step is logged as skipped and the run ends as "skipped".
// - any other type ("api", "ai", "webhook-out", ...): executed by the
//   handler the caller injects for that type. Handlers receive
//   (step, context) and may return a value stored as context[step.id];
//   throwing marks the attempt failed. maxAttempts (default 1, capped
//   at 3) bounds retries — no infinite loops, no silent hammering.
//
// Idempotency: webhook senders retry deliveries, so planRun() checks a
// run ledger (previous runs with their idempotency keys) before a new
// run starts. Same key already recorded = duplicate delivery, do not
// run again. This is the pure decision; storing keys in Postgres with a
// unique index is the database slice that follows.
//
// Usage gate: checkUsageGate() is the pure plan-limit decision
// (runs used this month vs the plan limit) so a usage-based gate can be
// tested before any payments wiring exists. No prices live here.
//
// Pure: no React, no Supabase, no network. Handlers are injected, so
// tests measure the runner offline with fake handlers.

export const MAX_STEP_ATTEMPTS = 3;

function readPath(object, path) {
  return String(path || '')
    .split('.')
    .filter(Boolean)
    .reduce((value, key) => (value == null ? undefined : value[key]), object);
}

export function validateWorkflowDefinition(definition) {
  const steps = definition?.steps;
  if (!Array.isArray(steps) || steps.length === 0) {
    return 'A workflow needs at least one step.';
  }
  const seen = new Set();
  for (const step of steps) {
    if (!step?.id || !step?.type) return 'Every step needs an id and a type.';
    if (seen.has(step.id)) return `Duplicate step id: ${step.id}.`;
    seen.add(step.id);
    if (step.type === 'condition' && !step.field) {
      return `Condition step ${step.id} needs a field to check.`;
    }
  }
  return null;
}

// Should this delivery start a run, or is it a retry of one we already
// recorded? previousRuns: [{ idempotencyKey, status }, ...].
export function planRun(previousRuns, idempotencyKey) {
  if (!idempotencyKey) return { action: 'run', reason: 'No idempotency key supplied.' };
  const existing = (previousRuns || []).find(
    (run) => run?.idempotencyKey === idempotencyKey,
  );
  if (existing) {
    return {
      action: 'skip-duplicate',
      reason: `A run with this idempotency key already exists (${existing.status || 'recorded'}).`,
    };
  }
  return { action: 'run', reason: 'New idempotency key.' };
}

// Pure plan-limit decision. limit null/undefined means no gate (demo).
export function checkUsageGate(runsUsedThisMonth, limit) {
  if (limit == null) return { allowed: true, remaining: null };
  const used = Math.max(0, Number(runsUsedThisMonth) || 0);
  const cap = Math.max(0, Number(limit) || 0);
  return { allowed: used < cap, remaining: Math.max(0, cap - used) };
}

// Execute a workflow definition. Returns { status, log, context } where
// status is "success" | "failed" | "skipped" and log holds one entry
// per step: { stepId, type, status, attempts, detail }.
export async function runWorkflow(definition, input = {}, handlers = {}) {
  const problem = validateWorkflowDefinition(definition);
  if (problem) {
    return { status: 'failed', log: [], context: { input }, error: problem };
  }
  const context = { input };
  const log = [];
  let stopped = null; // 'skipped' after a false condition

  for (const step of definition.steps) {
    if (stopped) {
      log.push({ stepId: step.id, type: step.type, status: 'skipped', attempts: 0, detail: 'Earlier condition was false.' });
      continue;
    }
    if (step.type === 'condition') {
      const actual = readPath(input, step.field);
      const passed = actual === step.equals;
      log.push({
        stepId: step.id,
        type: step.type,
        status: passed ? 'success' : 'skipped',
        attempts: 1,
        detail: passed
          ? `${step.field} matched.`
          : `${step.field} did not match; remaining steps skipped.`,
      });
      if (!passed) stopped = 'skipped';
      continue;
    }
    const handler = handlers[step.type];
    if (typeof handler !== 'function') {
      log.push({ stepId: step.id, type: step.type, status: 'failed', attempts: 0, detail: `No handler registered for step type "${step.type}".` });
      return { status: 'failed', log, context, error: `No handler for step type "${step.type}".` };
    }
    const maxAttempts = Math.min(
      MAX_STEP_ATTEMPTS,
      Math.max(1, Number(step.maxAttempts) || 1),
    );
    let attempts = 0;
    let lastError = null;
    let done = false;
    while (attempts < maxAttempts && !done) {
      attempts += 1;
      try {
        context[step.id] = await handler(step, context);
        done = true;
      } catch (error) {
        lastError = error;
      }
    }
    if (!done) {
      log.push({ stepId: step.id, type: step.type, status: 'failed', attempts, detail: lastError?.message || 'Step failed.' });
      return { status: 'failed', log, context, error: lastError?.message || 'Step failed.' };
    }
    log.push({ stepId: step.id, type: step.type, status: 'success', attempts, detail: attempts > 1 ? `Succeeded on attempt ${attempts}.` : 'Succeeded.' });
  }
  return { status: stopped || 'success', log, context };
}
