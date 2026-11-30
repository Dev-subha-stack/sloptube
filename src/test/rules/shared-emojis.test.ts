import { describe, expect, it } from "vitest";
import { sharedEmojiName, splitEmojis } from "@/lib/emojis/rules";

describe("cross-channel emojis", () => {
  it("keeps same-named emojis distinct across channels", () => {
    const first = sharedEmojiName("first", "wave");
    const second = sharedEmojiName("second", "wave");
    const map = new Map([[first, "/first.webp"], [second, "/second.webp"]]);
    expect(splitEmojis(":first_wave: :second_wave:", map)).toEqual([
      { name: "first_wave", url: "/first.webp" }, " ", { name: "second_wave", url: "/second.webp" },
    ]);
  });
  it("uses the same shareable code in comments, posts, and messages", () => {
    const code = sharedEmojiName("Roblox", ":Kanna:");
    expect(code).toBe("roblox_kanna");
    expect(splitEmojis(`Hello :${code}:`, new Map([[code, "/kanna.webp"]]))).toEqual(["Hello ", { name: code, url: "/kanna.webp" }]);
  });
  it("leaves unknown emoji codes readable as text", () => {
    expect(splitEmojis(":deleted_wave:", new Map([["first_wave", "/first.webp"]]))).toEqual([":deleted_wave:"]);
  });
});