// Tests for lib/workflows/actions.js — the pause / resume and retry helpers.
import { describe, expect, it } from "vitest";

import {
  actionLabelForStatus,
  applyRetriedRuns,
  applyStatusOverrides,
  toggleWorkflowStatus,
} from "./actions.js";

describe("toggleWorkflowStatus", () => {
  it("pauses an active workflow", () => {
    expect(toggleWorkflowStatus("active")).toBe("paused");
  });

  it("resumes a paused or failed workflow", () => {
    expect(toggleWorkflowStatus("paused")).toBe("active");
    expect(toggleWorkflowStatus("failed")).toBe("active");
  });

  it("pauses an unknown status rather than crashing", () => {
    expect(toggleWorkflowStatus("archived")).toBe("paused");
    expect(toggleWorkflowStatus(undefined)).toBe("paused");
  });
});

describe("actionLabelForStatus", () => {
  it("offers Pause for an active workflow and Resume otherwise", () => {
    expect(actionLabelForStatus("active")).toBe("Pause");
    expect(actionLabelForStatus("paused")).toBe("Resume");
    expect(actionLabelForStatus("failed")).toBe("Resume");
    expect(actionLabelForStatus("archived")).toBe("Pause");
  });
});

describe("applyStatusOverrides", () => {
  const rows = [
    { name: "New lead → CRM sync", status: "active" },
    { name: "Weekly report digest", status: "paused" },
  ];

  it("applies overrides by workflow name and leaves other rows alone", () => {
    const result = applyStatusOverrides(rows, { "Weekly report digest": "active" });
    expect(result).toEqual([
      { name: "New lead → CRM sync", status: "active" },
      { name: "Weekly report digest", status: "active" },
    ]);
  });

  it("ignores overrides for names that are not in the list", () => {
    expect(applyStatusOverrides(rows, { "No such workflow": "paused" })).toEqual(rows);
  });

  it("returns the same list when there are no overrides, and an empty list for bad input", () => {
    expect(applyStatusOverrides(rows, {})).toBe(rows);
    expect(applyStatusOverrides(rows, null)).toBe(rows);
    expect(applyStatusOverrides(null, {})).toEqual([]);
    expect(applyStatusOverrides(undefined, {})).toEqual([]);
  });

  it("never mutates the input rows", () => {
    const before = structuredClone(rows);
    applyStatusOverrides(rows, { "Weekly report digest": "active" });
    expect(rows).toEqual(before);
  });
});

describe("applyRetriedRuns", () => {
  const runs = [
    { id: "run-1", status: "success" },
    { id: "run-2", status: "failed" },
    { id: "run-3", status: "success" },
  ];

  it("marks only failed runs whose id is in the list as retried", () => {
    const result = applyRetriedRuns(runs, ["run-1", "run-2"]);
    expect(result).toEqual([
      { id: "run-1", status: "success" },
      { id: "run-2", status: "retried" },
      { id: "run-3", status: "success" },
    ]);
  });

  it("ignores ids that match no run", () => {
    expect(applyRetriedRuns(runs, ["run-99"])).toEqual(runs);
  });

  it("is a no-op the second time: a retried run is no longer failed", () => {
    const once = applyRetriedRuns(runs, ["run-2"]);
    expect(applyRetriedRuns(once, ["run-2"])).toEqual(once);
  });

  it("returns the same list when there are no retried ids, and an empty list for bad input", () => {
    expect(applyRetriedRuns(runs, [])).toBe(runs);
    expect(applyRetriedRuns(runs, null)).toBe(runs);
    expect(applyRetriedRuns(null, ["run-2"])).toEqual([]);
    expect(applyRetriedRuns(undefined, ["run-2"])).toEqual([]);
  });

  it("never mutates the input runs", () => {
    const before = structuredClone(runs);
    applyRetriedRuns(runs, ["run-2"]);
    expect(runs).toEqual(before);
  });
});
