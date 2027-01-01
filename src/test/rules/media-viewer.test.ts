import { describe, expect, it } from "vitest";
import { clampPan, clampZoom, formatMediaTime, zoomAround } from "@/lib/messages/mediaViewer";

describe("chat media viewer", () => {
  it("limits zoom and preserves the point under the pointer when zooming", () => {
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(8)).toBe(5);
    expect(zoomAround({ x: 10, y: 20 }, 1, 2, { x: 30, y: 40 })).toEqual({ x: -10, y: 0 });
  });

  it("bounds panning to the visible image, including after rotation", () => {
    const image = { width: 200, height: 100 };
    const viewport = { width: 200, height: 100 };
    expect(clampPan({ x: 500, y: -500 }, 2, 0, image, viewport)).toEqual({ x: 100, y: -50 });
    expect(clampPan({ x: 500, y: -500 }, 2, 90, image, viewport)).toEqual({ x: 0, y: -150 });
    expect(clampPan({ x: 20, y: 20 }, 1, 0, image, viewport)).toEqual({ x: 0, y: 0 });
  });

  it("formats video times and handles unknown durations", () => {
    expect(formatMediaTime(65.9)).toBe("1:05");
    expect(formatMediaTime(3661)).toBe("1:01:01");
    expect(formatMediaTime(Infinity)).toBe("0:00");
  });
});
