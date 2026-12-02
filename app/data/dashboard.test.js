// Shape tests for app/data/dashboard.js — the demo data module.
// These pin the contract the components rely on: every workflow has the
// fields the table sorts and filters by, and every run points at a real
// workflow, so the two can never drift apart silently.
import { describe, expect, it } from "vitest";

import { runs, sidebarLinks, stats, workflows, workspaceName } from "./dashboard.js";

describe("dashboard data module", () => {
  it("has a non-empty workspace name", () => {
    expect(typeof workspaceName).toBe("string");
    expect(workspaceName.length).toBeGreaterThan(0);
  });

  it("has the four sidebar links with exactly one active", () => {
    expect(sidebarLinks.map((link) => link.label)).toEqual([
      "Overview",
      "Workflows",
      "Runs",
      "Settings",
    ]);
    expect(sidebarLinks.filter((link) => link.active)).toHaveLength(1);
    expect(sidebarLinks.find((link) => link.active).label).toBe("Overview");
  });

  it("has four stat cards, each with a label, value, and trend", () => {
    expect(stats).toHaveLength(4);
    for (const stat of stats) {
      expect(typeof stat.label).toBe("string");
      expect(stat.label.length).toBeGreaterThan(0);
      expect(typeof stat.value).toBe("string");
      expect(stat.value.length).toBeGreaterThan(0);
      expect(typeof stat.trend).toBe("string");
    }
  });

  it("has five workflows with unique names and sortable fields", () => {
    expect(workflows).toHaveLength(5);
    const names = workflows.map((workflow) => workflow.name);
    expect(new Set(names).size).toBe(names.length);
    for (const workflow of workflows) {
      expect(typeof workflow.name).toBe("string");
      expect(workflow.name.length).toBeGreaterThan(0);
      expect(["active", "paused", "failed"]).toContain(workflow.status);
      expect(typeof workflow.lastRun).toBe("string");
      expect(typeof workflow.successRate).toBe("number");
      expect(workflow.successRate).toBeGreaterThanOrEqual(0);
      expect(workflow.successRate).toBeLessThanOrEqual(100);
    }
  });

  it("has four runs with unique ids that each point at a real workflow", () => {
    expect(runs).toHaveLength(4);
    const ids = runs.map((run) => run.id);
    expect(new Set(ids).size).toBe(ids.length);
    const workflowNames = new Set(workflows.map((workflow) => workflow.name));
    for (const run of runs) {
      expect(workflowNames.has(run.workflow)).toBe(true);
      expect(typeof run.time).toBe("string");
      expect(typeof run.status).toBe("string");
      expect(typeof run.detail).toBe("string");
    }
  });
});
