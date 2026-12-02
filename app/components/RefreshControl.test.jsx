// @vitest-environment jsdom
// Component tests for app/components/RefreshControl.jsx.
// Plain DOM assertions only (no jest-dom matchers installed).
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import RefreshControl from "./RefreshControl.jsx";

function renderControl(props = {}) {
  return render(
    <RefreshControl
      lastSynced={null}
      refreshing={false}
      refreshError={null}
      onRefresh={vi.fn()}
      demo={false}
      {...props}
    />,
  );
}

describe("RefreshControl", () => {
  it("shows a Refresh button that calls onRefresh when clicked", () => {
    const onRefresh = vi.fn();
    renderControl({ onRefresh });
    const button = screen.getByRole("button", { name: "Refresh" });
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("shows Refreshing…, disables the button, and marks it busy while refreshing", () => {
    renderControl({ refreshing: true });
    const button = screen.getByRole("button", { name: "Refreshing…" });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
  });

  it("says Not synced yet with no timestamp, and Last synced once there is one", () => {
    const { rerender } = renderControl({ lastSynced: null });
    expect(screen.getByRole("status").textContent).toBe("Not synced yet");

    rerender(
      <RefreshControl
        lastSynced={new Date(2026, 10, 24, 9, 15, 2)}
        refreshing={false}
        refreshError={null}
        onRefresh={vi.fn()}
        demo={false}
      />,
    );
    expect(screen.getByRole("status").textContent).toMatch(/Last synced:/);
  });

  it("shows the demo note only in demo mode", () => {
    const { rerender } = renderControl({ demo: true });
    expect(
      screen.getByText("Demo data is static — refresh only updates the sync time."),
    ).toBeTruthy();

    rerender(
      <RefreshControl
        lastSynced={null}
        refreshing={false}
        refreshError={null}
        onRefresh={vi.fn()}
        demo={false}
      />,
    );
    expect(
      screen.queryByText("Demo data is static — refresh only updates the sync time."),
    ).toBeNull();
  });

  it("shows a refresh error as an alert, and nothing when there is no error", () => {
    const { rerender } = renderControl({ refreshError: "Sync failed — try again." });
    expect(screen.getByRole("alert").textContent).toBe("Sync failed — try again.");

    rerender(
      <RefreshControl
        lastSynced={null}
        refreshing={false}
        refreshError={null}
        onRefresh={vi.fn()}
        demo={false}
      />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
