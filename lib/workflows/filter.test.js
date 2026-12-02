// Tests for lib/workflows/filter.js — the workflows-table filter.
import { describe, expect, it } from "vitest";

import { distinctStatuses, filterWorkflows } from "./filter.js";

const rows = [
  { name: "New lead → CRM sync", status: "active", lastRun: "3 min ago", successRate: 99 },
  { name: "Weekly report digest", status: "paused", lastRun: "2 days ago", successRate: 96 },
  { name: "Order fulfillment webhook", status: "failed", lastRun: "1 hr ago", successRate: 82 },
];

describe("filterWorkflows", () => {
  it("returns every row when status is all and the query is empty", () => {
    expect(filterWorkflows(rows, { status: "all", query: "" })).toEqual(rows);
    expect(filterWorkflows(rows)).toEqual(rows);
  });

  it("keeps only rows whose status matches exactly", () => {
    expect(filterWorkflows(rows, { status: "active" })).toEqual([rows[0]]);
    expect(filterWorkflows(rows, { status: "paused" })).toEqual([rows[1]]);
    expect(filterWorkflows(rows, { status: "failed" })).toEqual([rows[2]]);
  });

  it("returns nothing for a status no row has", () => {
    expect(filterWorkflows(rows, { status: "archived" })).toEqual([]);
  });

  it("matches the query case-insensitively as a name substring", () => {
    expect(filterWorkflows(rows, { query: "crm" })).toEqual([rows[0]]);
    expect(filterWorkflows(rows, { query: "CRM" })).toEqual([rows[0]]);
    expect(filterWorkflows(rows, { query: "digest" })).toEqual([rows[1]]);
  });

  it("trims the query before matching", () => {
    expect(filterWorkflows(rows, { query: "  webhook  " })).toEqual([rows[2]]);
  });

  it("returns nothing when the query matches no name", () => {
    expect(filterWorkflows(rows, { query: "zzz" })).toEqual([]);
  });

  it("never matches a row with a missing name against a non-empty query", () => {
    const nameless = [{ status: "active" }, { name: "Lead sync", status: "active" }];
    expect(filterWorkflows(nameless, { query: "lead" })).toEqual([nameless[1]]);
    expect(filterWorkflows(nameless, { query: "" })).toEqual(nameless);
  });

  it("combines the status and query filters", () => {
    expect(filterWorkflows(rows, { status: "active", query: "lead" })).toEqual([rows[0]]);
    expect(filterWorkflows(rows, { status: "paused", query: "lead" })).toEqual([]);
  });

  it("returns an empty list for a missing rows list and never mutates the input", () => {
    expect(filterWorkflows(null)).toEqual([]);
    expect(filterWorkflows(undefined)).toEqual([]);
    const before = [...rows];
    const result = filterWorkflows(rows, { status: "active" });
    expect(result).not.toBe(rows);
    expect(rows).toEqual(before);
  });
});

describe("distinctStatuses", () => {
  it("orders the known statuses active, paused, failed first", () => {
    expect(distinctStatuses([rows[2], rows[0], rows[1]])).toEqual([
      "active",
      "paused",
      "failed",
    ]);
  });

  it("appends unknown statuses after the known ones, in encounter order", () => {
    const mixed = [
      { status: "archived" },
      { status: "failed" },
      { status: "draft" },
      { status: "active" },
    ];
    expect(distinctStatuses(mixed)).toEqual(["active", "failed", "archived", "draft"]);
  });

  it("dedupes statuses and skips missing ones", () => {
    expect(
      distinctStatuses([
        { status: "active" },
        { status: "active" },
        { status: null },
        {},
      ]),
    ).toEqual(["active"]);
  });

  it("returns an empty list for a missing or empty rows list", () => {
    expect(distinctStatuses([])).toEqual([]);
    expect(distinctStatuses(null)).toEqual([]);
    expect(distinctStatuses(undefined)).toEqual([]);
  });
});
