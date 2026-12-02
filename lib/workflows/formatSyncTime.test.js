// Tests for lib/workflows/formatSyncTime.js — the "Last synced" label.
import { describe, expect, it } from "vitest";

import { formatSyncTime } from "./formatSyncTime.js";

describe("formatSyncTime", () => {
  it("returns an em dash for anything that is not a valid Date", () => {
    expect(formatSyncTime(null)).toBe("—");
    expect(formatSyncTime(undefined)).toBe("—");
    expect(formatSyncTime(new Date("not a date"))).toBe("—");
    expect(formatSyncTime("9:15 AM")).toBe("—");
    expect(formatSyncTime(1234567890)).toBe("—");
  });

  it("returns a locale time string with hours, minutes, and seconds for a valid Date", () => {
    // Local time, so the rendered hour/minute/second match the input
    // whatever the machine's timezone is.
    const result = formatSyncTime(new Date(2026, 10, 24, 9, 15, 2));
    expect(result).not.toBe("—");
    expect(result).toMatch(/\d{1,2}:15:02/);
  });
});
