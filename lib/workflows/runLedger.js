// Pure mapping from a runner result to a database run-ledger row.
//
// Why this exists: the runner core (runner.js) returns
// { status, log, context }, and planRun() decides idempotency against
// a ledger passed in. The database slice adds the ledger columns to
// public.runs (idempotency_key, trigger, step_log, started/finished)
// plus a unique index, so the same webhook delivery cannot be recorded
// twice even from two servers at once. This module is the one place
// that turns a run result into that row shape, so the webhook route
// (next slice) cannot invent its own mapping.
//
// Honest limits: context values are NOT stored (they can hold lead
// data or API responses); only the per-step log (id, type, status,
// attempts, short detail) is persisted. Detail text is truncated so a
// chatty error cannot bloat the ledger.

export const RUN_TRIGGERS = ['manual', 'webhook', 'schedule'];
const MAX_DETAIL_LENGTH = 300;

function cleanDetail(value) {
  return String(value || '').slice(0, MAX_DETAIL_LENGTH);
}

export function summarizeRunLog(log) {
  const entries = Array.isArray(log) ? log : [];
  if (entries.length === 0) return 'No steps ran.';
  const counts = { success: 0, failed: 0, skipped: 0 };
  for (const entry of entries) {
    if (entry?.status in counts) counts[entry.status] += 1;
  }
  const parts = [];
  if (counts.success) parts.push(`${counts.success} succeeded`);
  if (counts.failed) parts.push(`${counts.failed} failed`);
  if (counts.skipped) parts.push(`${counts.skipped} skipped`);
  return parts.join(', ') + '.';
}

// runResult: the object runWorkflow() returns.
// meta: { workflowId, workflowName, idempotencyKey, trigger,
//         startedAt, finishedAt } — timestamps are ISO strings the
// caller supplies (this module never reads the clock, so tests are
// deterministic). user_id is deliberately absent: the caller sets it
// from the authenticated/API-key owner, never from payload data.
export function toRunRecord(runResult, meta = {}) {
  const status = ['success', 'failed', 'skipped'].includes(runResult?.status)
    ? runResult.status
    : 'failed';
  const log = Array.isArray(runResult?.log) ? runResult.log : [];
  return {
    workflow_id: meta.workflowId || null,
    workflow_name: String(meta.workflowName || 'Untitled workflow').slice(0, 200),
    status,
    trigger: RUN_TRIGGERS.includes(meta.trigger) ? meta.trigger : 'manual',
    idempotency_key: meta.idempotencyKey
      ? String(meta.idempotencyKey).slice(0, 200)
      : null,
    detail: cleanDetail(runResult?.error || summarizeRunLog(log)),
    step_log: log.map((entry) => ({
      stepId: String(entry?.stepId || ''),
      type: String(entry?.type || ''),
      status: ['success', 'failed', 'skipped'].includes(entry?.status)
        ? entry.status
        : 'failed',
      attempts: Math.max(0, Number(entry?.attempts) || 0),
      detail: cleanDetail(entry?.detail),
    })),
    started_at: meta.startedAt || null,
    finished_at: meta.finishedAt || null,
  };
}
