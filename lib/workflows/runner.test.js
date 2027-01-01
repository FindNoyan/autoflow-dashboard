// Tests for lib/workflows/runner.js — the workflow-runner core.
import { describe, expect, it } from "vitest";

import { checkUsageGate, planRun, runWorkflow, validateWorkflowDefinition } from "./runner.js";

describe("validateWorkflowDefinition", () => {
  it("rejects empty, id-less, duplicate-id, and field-less condition steps", () => {
    expect(validateWorkflowDefinition({ steps: [] })).toMatch(/at least one/);
    expect(validateWorkflowDefinition({ steps: [{ type: "api" }] })).toMatch(/id and a type/);
    expect(validateWorkflowDefinition({ steps: [{ id: "a", type: "api" }, { id: "a", type: "api" }] })).toMatch(/Duplicate/);
    expect(validateWorkflowDefinition({ steps: [{ id: "c", type: "condition" }] })).toMatch(/field/);
    expect(validateWorkflowDefinition({ steps: [{ id: "a", type: "api" }] })).toBeNull();
  });
});

describe("planRun (idempotency)", () => {
  it("skips a delivery whose key is already recorded", () => {
    expect(planRun([{ idempotencyKey: "k1", status: "success" }], "k1").action).toBe("skip-duplicate");
    expect(planRun([{ idempotencyKey: "k1" }], "k2").action).toBe("run");
    expect(planRun([], null).action).toBe("run");
  });
});

describe("checkUsageGate", () => {
  it("allows under the limit, blocks at it, and treats null as no gate", () => {
    expect(checkUsageGate(3, 10)).toEqual({ allowed: true, remaining: 7 });
    expect(checkUsageGate(10, 10)).toEqual({ allowed: false, remaining: 0 });
    expect(checkUsageGate(999, null)).toEqual({ allowed: true, remaining: null });
  });
});

describe("runWorkflow", () => {
  it("runs steps in order and stores handler results in context", async () => {
    const result = await runWorkflow(
      { steps: [{ id: "fetch", type: "api" }, { id: "notify", type: "webhook-out" }] },
      { lead: { stage: "New" } },
      { api: async () => ({ ok: true }), "webhook-out": async (step, ctx) => ctx.fetch.ok },
    );
    expect(result.status).toBe("success");
    expect(result.log.map((e) => e.status)).toEqual(["success", "success"]);
    expect(result.context.notify).toBe(true);
  });

  it("a false condition skips the rest and ends as skipped", async () => {
    const result = await runWorkflow(
      { steps: [{ id: "gate", type: "condition", field: "lead.stage", equals: "Won" }, { id: "notify", type: "api" }] },
      { lead: { stage: "New" } },
      { api: async () => { throw new Error("must not run"); } },
    );
    expect(result.status).toBe("skipped");
    expect(result.log.map((e) => e.status)).toEqual(["skipped", "skipped"]);
  });

  it("retries a failing step up to maxAttempts, then succeeds", async () => {
    let calls = 0;
    const result = await runWorkflow(
      { steps: [{ id: "flaky", type: "api", maxAttempts: 3 }] },
      {},
      { api: async () => { calls += 1; if (calls < 3) throw new Error("boom"); return "ok"; } },
    );
    expect(result.status).toBe("success");
    expect(result.log[0].attempts).toBe(3);
  });

  it("caps attempts at 3 and fails honestly after exhausting them", async () => {
    let calls = 0;
    const result = await runWorkflow(
      { steps: [{ id: "bad", type: "api", maxAttempts: 99 }, { id: "later", type: "api" }] },
      {},
      { api: async () => { calls += 1; throw new Error("always down"); } },
    );
    expect(result.status).toBe("failed");
    expect(calls).toBe(3);
    expect(result.log).toHaveLength(1);
  });

  it("fails plainly when no handler is registered for a step type", async () => {
    const result = await runWorkflow({ steps: [{ id: "x", type: "ai" }] }, {}, {});
    expect(result.status).toBe("failed");
    expect(result.error).toMatch(/No handler/);
  });
});
