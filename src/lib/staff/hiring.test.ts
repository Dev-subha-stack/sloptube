import { describe, expect, it } from "vitest";
import { matchesStaffSearch, STAFF_OPENINGS } from "./hiring";

describe("staff hiring templates", () => {
  it("includes the six requested positions with editable questions", () => {
    expect(STAFF_OPENINGS.map((opening) => opening.title)).toEqual([
      "Trial Helper", "Junior Moderator", "Moderator", "Senior Moderator", "Head Moderator", "Staff Lead",
    ]);
    expect(STAFF_OPENINGS.every((opening) => opening.description && opening.questions.length > 0)).toBe(true);
  });

  it("matches text without case or surrounding whitespace", () => {
    expect(matchesStaffSearch("  ALICE ", null, "@Alice", "A report")).toBe(true);
    expect(matchesStaffSearch("missing", null, "A report")).toBe(false);
    expect(matchesStaffSearch("", null)).toBe(true);
  });
});
