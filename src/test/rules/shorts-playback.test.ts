import { describe, expect, it } from "vitest";
import { chooseActiveShortIndex, shouldAutoPlayShort } from "@/lib/shorts/playback";

describe("Snips playback lifecycle", () => {
  it("autoplays a ready, active, unfinished Snip", () => {
    expect(
      shouldAutoPlayShort({
        cancelled: false,
        active: true,
        sourceReady: true,
        paused: true,
        ended: false,
        completed: false,
      }),
    ).toBe(true);
  });

  it("never auto-replays a Snip after it has ended", () => {
    expect(
      shouldAutoPlayShort({
        cancelled: false,
        active: true,
        sourceReady: true,
        paused: true,
        ended: true,
        completed: false,
      }),
    ).toBe(false);
  });

  it("remembers completion after a player has been unmounted and recreated", () => {
    expect(
      shouldAutoPlayShort({
        cancelled: false,
        active: true,
        sourceReady: true,
        paused: true,
        ended: false,
        completed: true,
      }),
    ).toBe(false);
  });

  it("does not start an inactive, unready or cancelled player", () => {
    const base = {
      cancelled: false,
      active: true,
      sourceReady: true,
      paused: true,
      ended: false,
      completed: false,
    };
    expect(shouldAutoPlayShort({ ...base, active: false })).toBe(false);
    expect(shouldAutoPlayShort({ ...base, sourceReady: false })).toBe(false);
    expect(shouldAutoPlayShort({ ...base, cancelled: true })).toBe(false);
  });

  it("selects only the most visible Snip from an observer batch", () => {
    expect(
      chooseActiveShortIndex([
        { index: 0, isIntersecting: true, intersectionRatio: 0.74 },
        { index: 1, isIntersecting: true, intersectionRatio: 0.91 },
        { index: 2, isIntersecting: true, intersectionRatio: 0.65 },
      ]),
    ).toBe(1);
  });

  it("ignores stale, non-visible and below-threshold observer entries", () => {
    expect(
      chooseActiveShortIndex([
        { index: 1, isIntersecting: false, intersectionRatio: 1 },
        { index: 2, isIntersecting: true, intersectionRatio: 0.59 },
      ]),
    ).toBeNull();
  });
});
