import { describe, expect, it } from "vitest";
import { pollCountsFromTotals } from "@/lib/posts/rules";

describe("public poll aggregates", () => {
  it("preserves full counts without requiring voter identities", () => {
    expect(pollCountsFromTotals(3, [{ option_index: 0, vote_count: 7 }, { option_index: 2, vote_count: 4 }])).toEqual([7, 0, 4]);
  });
  it("ignores invalid options and counts", () => {
    expect(pollCountsFromTotals(2, [{ option_index: 2, vote_count: 4 }, { option_index: 0, vote_count: -1 }, { option_index: 1, vote_count: 1.5 }])).toEqual([0, 0]);
  });
});