/**
 * Small, deterministic rules for the vertical Snips player.
 * Kept separate so the two regressions (replaying a finished clip and
 * selecting several stale IntersectionObserver entries) can be tested.
 */
export type ShortVisibilityEntry = {
  index: number;
  isIntersecting: boolean;
  intersectionRatio: number;
};

export function chooseActiveShortIndex(
  entries: ShortVisibilityEntry[],
  threshold = 0.6,
): number | null {
  let winner: ShortVisibilityEntry | null = null;
  for (const entry of entries) {
    if (
      !entry.isIntersecting ||
      !Number.isInteger(entry.index) ||
      entry.index < 0 ||
      entry.intersectionRatio < threshold
    ) {
      continue;
    }
    if (!winner || entry.intersectionRatio > winner.intersectionRatio) {
      winner = entry;
    }
  }
  return winner?.index ?? null;
}

export function shouldAutoPlayShort(state: {
  cancelled: boolean;
  active: boolean;
  sourceReady: boolean;
  paused: boolean;
  ended: boolean;
  completed: boolean;
}): boolean {
  return (
    !state.cancelled &&
    state.active &&
    state.sourceReady &&
    state.paused &&
    !state.ended &&
    !state.completed
  );
}
