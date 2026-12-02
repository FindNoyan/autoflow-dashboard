// Tests for lib/workflows/sort.js — the workflows-table sort.
import { describe, expect, it } from "vitest";

import { parseRelativeMinutes, sortWorkflows } from "./sort.js";

const rows = [
  { name: "Weekly report digest", status: "paused", lastRun: "2 days ago", successRate: 96 },
  { name: "New lead → CRM sync", status: "active", lastRun: "3 min ago", successRate: 99 },
  { name: "Order fulfillment webhook", status: "failed", lastRun: "1 hr ago", successRate: 82 },
];

describe("parseRelativeMinutes", () => {
  it("parses minutes, hours, days, weeks, and months into minutes ago", () => {
    expect(parseRelativeMinutes("3 min ago")).toBe(3);
    expect(parseRelativeMinutes("15 mins ago")).toBe(15);
    expect(parseRelativeMinutes("1 hr ago")).toBe(60);
    expect(parseRelativeMinutes("2 hours ago")).toBe(120);
    expect(parseRelativeMinutes("2 days ago")).toBe(2880);
    expect(parseRelativeMinutes("1 week ago")).toBe(10080);
    expect(parseRelativeMinutes("1 month ago")).toBe(43200);
  });

  it("is case-insensitive and ignores surrounding whitespace", () => {
    expect(parseRelativeMinutes("3 MIN AGO")).toBe(3);
    expect(parseRelativeMinutes("  3 min ago  ")).toBe(3);
  });

  it("returns null for labels it cannot parse", () => {
    expect(parseRelativeMinutes("—")).toBeNull();
    expect(parseRelativeMinutes("yesterday")).toBeNull();
    expect(parseRelativeMinutes("")).toBeNull();
    expect(parseRelativeMinutes("3 min")).toBeNull();
    expect(parseRelativeMinutes(null)).toBeNull();
    expect(parseRelativeMinutes(5)).toBeNull();
  });
});

describe("sortWorkflows", () => {
  it("sorts by name A-Z ascending and Z-A descending, case-insensitively", () => {
    const names = [
      { name: "Banana" },
      { name: "apple" },
      { name: "Cherry" },
    ];
    expect(sortWorkflows(names, { key: "name", direction: "asc" }).map((r) => r.name)).toEqual([
      "apple",
      "Banana",
      "Cherry",
    ]);
    expect(sortWorkflows(names, { key: "name", direction: "desc" }).map((r) => r.name)).toEqual([
      "Cherry",
      "Banana",
      "apple",
    ]);
  });

  it("sorts by name ascending when no options are given", () => {
    expect(sortWorkflows(rows).map((r) => r.name)).toEqual([
      "New lead → CRM sync",
      "Order fulfillment webhook",
      "Weekly report digest",
    ]);
  });

  it("sorts by last run most recent first ascending, oldest first descending", () => {
    expect(
      sortWorkflows(rows, { key: "lastRun", direction: "asc" }).map((r) => r.name),
    ).toEqual([
      "New lead → CRM sync",
      "Order fulfillment webhook",
      "Weekly report digest",
    ]);
    expect(
      sortWorkflows(rows, { key: "lastRun", direction: "desc" }).map((r) => r.name),
    ).toEqual([
      "Weekly report digest",
      "Order fulfillment webhook",
      "New lead → CRM sync",
    ]);
  });

  it("sorts an unparseable last-run label last in either direction", () => {
    const withDash = [
      { name: "A", lastRun: "—" },
      { name: "B", lastRun: "3 min ago" },
      { name: "C", lastRun: "2 days ago" },
    ];
    expect(sortWorkflows(withDash, { key: "lastRun", direction: "asc" }).map((r) => r.name)).toEqual([
      "B",
      "C",
      "A",
    ]);
    expect(sortWorkflows(withDash, { key: "lastRun", direction: "desc" }).map((r) => r.name)).toEqual([
      "C",
      "B",
      "A",
    ]);
  });

  it("sorts by success rate lowest first ascending, highest first descending", () => {
    expect(
      sortWorkflows(rows, { key: "successRate", direction: "asc" }).map((r) => r.name),
    ).toEqual([
      "Order fulfillment webhook",
      "Weekly report digest",
      "New lead → CRM sync",
    ]);
    expect(
      sortWorkflows(rows, { key: "successRate", direction: "desc" }).map((r) => r.name),
    ).toEqual([
      "New lead → CRM sync",
      "Weekly report digest",
      "Order fulfillment webhook",
    ]);
  });

  it("sorts a missing success rate last in either direction, never as 0%", () => {
    const withMissing = [
      { name: "A", successRate: null },
      { name: "B", successRate: 50 },
      { name: "C", successRate: "" },
      { name: "D" },
    ];
    expect(
      sortWorkflows(withMissing, { key: "successRate", direction: "asc" }).map((r) => r.name),
    ).toEqual(["B", "A", "C", "D"]);
    expect(
      sortWorkflows(withMissing, { key: "successRate", direction: "desc" }).map((r) => r.name),
    ).toEqual(["B", "A", "C", "D"]);
  });

  it("treats a real 0% success rate as a rate, not as missing", () => {
    const withZero = [
      { name: "A", successRate: 50 },
      { name: "B", successRate: 0 },
    ];
    expect(
      sortWorkflows(withZero, { key: "successRate", direction: "asc" }).map((r) => r.name),
    ).toEqual(["B", "A"]);
  });

  it("is stable: equal rows keep their original order", () => {
    const equal = [
      { name: "First", successRate: 90 },
      { name: "Second", successRate: 90 },
      { name: "Third", successRate: 90 },
    ];
    expect(
      sortWorkflows(equal, { key: "successRate", direction: "asc" }).map((r) => r.name),
    ).toEqual(["First", "Second", "Third"]);
  });

  it("falls back to name order for an unknown key", () => {
    expect(sortWorkflows(rows, { key: "status" }).map((r) => r.name)).toEqual([
      "New lead → CRM sync",
      "Order fulfillment webhook",
      "Weekly report digest",
    ]);
  });

  it("returns an empty list for a missing rows list and never mutates the input", () => {
    expect(sortWorkflows(null)).toEqual([]);
    expect(sortWorkflows(undefined)).toEqual([]);
    const before = [...rows];
    const result = sortWorkflows(rows, { key: "name" });
    expect(result).not.toBe(rows);
    expect(rows).toEqual(before);
  });
});
