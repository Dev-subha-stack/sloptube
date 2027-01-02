import { describe, expect, it } from "vitest";
import { isShort, shortProblem } from "./rules";

describe("square Snips", () => {
  const square = { width: 720, height: 720, durationS: 45 };
  it("accepts a square clip unless the uploader opts out", () => {
    expect(isShort(square)).toBe(true);
    expect(isShort(square, false)).toBe(false);
    expect(shortProblem(square)).toBeNull();
  });
  it("still rejects wide, long and incomplete clips", () => {
    for (const shape of [
      { ...square, width: 1280 },
      { ...square, durationS: 62 },
      { ...square, height: null },
    ]) {
      expect(isShort(shape)).toBe(false);
      expect(shortProblem(shape)).not.toBeNull();
    }
  });
});
