// @vitest-environment jsdom
// Component tests for app/components/StatusDot.jsx.
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";

import StatusDot from "./StatusDot.jsx";

describe("StatusDot", () => {
  it("shows a teal dot with the active pulse class for an active workflow", () => {
    const { container } = render(<StatusDot status="active" />);
    expect(container.firstChild.className).toContain("bg-teal");
    expect(container.firstChild.className).toContain("status-dot--active");
  });

  it("shows a muted dot with no pulse class for a paused workflow", () => {
    const { container } = render(<StatusDot status="paused" />);
    expect(container.firstChild.className).toContain("bg-muted");
    expect(container.firstChild.className).not.toContain("status-dot--active");
  });

  it("shows a red dot with no pulse class for a failed workflow", () => {
    const { container } = render(<StatusDot status="failed" />);
    expect(container.firstChild.className).toContain("bg-red");
    expect(container.firstChild.className).not.toContain("status-dot--active");
  });

  it("still renders a dot for an unknown status instead of crashing", () => {
    const { container } = render(<StatusDot status="archived" />);
    expect(container.firstChild.tagName).toBe("SPAN");
  });
});
