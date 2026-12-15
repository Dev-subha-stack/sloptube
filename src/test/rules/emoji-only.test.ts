import { describe, expect, it } from "vitest";
import { isSingleEmoji } from "@/lib/emojis/rules";

describe("single emoji messages", () => {
  it("recognises one Unicode emoji, including joined sequences and modifiers", () => {
    expect(isSingleEmoji("😀")).toBe(true);
    expect(isSingleEmoji("❤️")).toBe(true);
    expect(isSingleEmoji("👍🏽")).toBe(true);
    expect(isSingleEmoji("👨‍👩‍👧‍👦")).toBe(true);
    expect(isSingleEmoji("🇮🇳")).toBe(true);
    expect(isSingleEmoji("1️⃣")).toBe(true);
  });

  it("recognises one known custom emoji code", () => {
    expect(isSingleEmoji(":subha_heart:", new Map([["subha_heart", "/emoji.png"]]))).toBe(true);
    expect(isSingleEmoji(":unknown_heart:", new Map([["subha_heart", "/emoji.png"]]))).toBe(false);
  });

  it("does not treat text or multiple emojis as a one-emoji message", () => {
    expect(isSingleEmoji("hello 😀")).toBe(false);
    expect(isSingleEmoji("😀 😀")).toBe(false);
    expect(isSingleEmoji("")).toBe(false);
  });
});
