import { describe, expect, it } from 'vitest';
import { summarizeRunLog, toRunRecord } from './runLedger.js';

describe('summarizeRunLog', () => {
  it('counts step outcomes', () => {
    expect(summarizeRunLog([
      { status: 'success' }, { status: 'success' }, { status: 'skipped' },
    ])).toBe('2 succeeded, 1 skipped.');
  });
  it('handles an empty log', () => {
    expect(summarizeRunLog([])).toBe('No steps ran.');
  });
});

describe('toRunRecord', () => {
  it('maps a successful run to a ledger row without context data', () => {
    const row = toRunRecord(
      {
        status: 'success',
        log: [{ stepId: 'a', type: 'api', status: 'success', attempts: 2, detail: 'ok' }],
        context: { input: { email: 'secret@example.com' } },
      },
      { workflowName: 'Lead sync', trigger: 'webhook', idempotencyKey: 'evt-1' },
    );
    expect(row.status).toBe('success');
    expect(row.trigger).toBe('webhook');
    expect(row.idempotency_key).toBe('evt-1');
    expect(row.step_log).toHaveLength(1);
    expect(JSON.stringify(row)).not.toContain('secret@example.com');
    expect(row).not.toHaveProperty('user_id');
  });

  it('keeps skipped as a first-class status', () => {
    expect(toRunRecord({ status: 'skipped', log: [] }).status).toBe('skipped');
  });

  it('unknown status and trigger fall back safely', () => {
    const row = toRunRecord({ status: 'exploded', log: [] }, { trigger: 'telepathy' });
    expect(row.status).toBe('failed');
    expect(row.trigger).toBe('manual');
  });

  it('error text becomes the detail, truncated', () => {
    const row = toRunRecord({ status: 'failed', log: [], error: 'x'.repeat(500) });
    expect(row.detail).toHaveLength(300);
  });

  it('no idempotency key stays null so manual runs never collide', () => {
    expect(toRunRecord({ status: 'success', log: [] }).idempotency_key).toBeNull();
  });
});
