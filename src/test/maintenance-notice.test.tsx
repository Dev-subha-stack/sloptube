import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MaintenanceNotice } from "@/components/announcements/MaintenanceNotice";
import { MAINTENANCE_NOTICE_END, MAINTENANCE_NOTICE_START, maintenanceNoticeLive } from "@/lib/announcements/maintenanceNotice";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  sessionStorage.clear();
});

describe("maintenance notice", () => {
  it("uses the scheduled India time boundaries", () => {
    expect(MAINTENANCE_NOTICE_END).toBe(Date.parse("2027-01-01T06:30:00Z"));
    expect(maintenanceNoticeLive(MAINTENANCE_NOTICE_START - 1)).toBe(false);
    expect(maintenanceNoticeLive(MAINTENANCE_NOTICE_START)).toBe(true);
    expect(maintenanceNoticeLive(MAINTENANCE_NOTICE_END - 1)).toBe(true);
    expect(maintenanceNoticeLive(MAINTENANCE_NOTICE_END)).toBe(false);
  });

  it("keeps the banner after closing the pop-up and removes it at the end", () => {
    vi.useFakeTimers();
    vi.setSystemTime(MAINTENANCE_NOTICE_END - 1000);
    const view = render(<MaintenanceNotice />);
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("region", { name: "Maintenance notice" })).toBeTruthy();
    view.unmount();
    render(<MaintenanceNotice />);
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("region", { name: "Maintenance notice" })).toBeNull();
  });
});
