// Tests for lib/workflows/detail.js — picking one workflow's runs.
import { describe, expect, it } from "vitest";

import { runsForWorkflow } from "./detail.js";

const runs = [
  { id: "run-1", workflow: "New lead → CRM sync", time: "10:42 AM", status: "success" },
  { id: "run-2", workflow: "Order fulfillment webhook", time: "10:15 AM", status: "failed" },
  { id: "run-3", workflow: "New lead → CRM sync", time: "9:58 AM", status: "success" },
];

describe("runsForWorkflow", () => {
  it("returns only the runs of the named workflow, in order", () => {
    expect(runsForWorkflow(runs, "New lead → CRM sync")).toEqual([runs[0], runs[2]]);
    expect(runsForWorkflow(runs, "Order fulfillment webhook")).toEqual([runs[1]]);
  });

  it("matches by exact name, not by substring", () => {
    expect(runsForWorkflow(runs, "New lead")).toEqual([]);
    expect(runsForWorkflow(runs, "new lead → crm sync")).toEqual([]);
  });

  it("returns an empty list for a workflow with no runs", () => {
    expect(runsForWorkflow(runs, "Weekly report digest")).toEqual([]);
  });

  it("returns an empty list for a missing runs list or a missing name", () => {
    expect(runsForWorkflow(null, "New lead → CRM sync")).toEqual([]);
    expect(runsForWorkflow(undefined, "New lead → CRM sync")).toEqual([]);
    expect(runsForWorkflow(runs, "")).toEqual([]);
    expect(runsForWorkflow(runs, null)).toEqual([]);
    expect(runsForWorkflow(runs, undefined)).toEqual([]);
  });

  it("skips null entries in the list and never mutates the input", () => {
    const withNulls = [null, runs[0], undefined, runs[1]];
    expect(runsForWorkflow(withNulls, "New lead → CRM sync")).toEqual([runs[0]]);
    const before = [...runs];
    runsForWorkflow(runs, "New lead → CRM sync");
    expect(runs).toEqual(before);
  });
});
