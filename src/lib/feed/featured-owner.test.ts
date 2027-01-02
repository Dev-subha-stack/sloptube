import { describe, expect, it } from "vitest";
import { pickOwnerFeatured } from "./featured";
import type { FeedCard } from "./types";

function card(id: string, handle: string, publishedAt: string, isShort = false): FeedCard {
  return {
    id, title: id, publishedAt, isShort, durationS: 10, thumbnail: "", spriteVtt: null,
    previewSrc: null, views: 0, channel: { id: handle, handle, name: handle, avatarUrl: null },
  };
}

describe("owner featured video", () => {
  it("chooses the latest non-Snip owner video", () => {
    const cards = [
      card("old", "Owner", "2026-01-01T00:00:00Z"),
      card("new", "owner", "2026-02-01T00:00:00Z"),
      card("snip", "owner", "2026-03-01T00:00:00Z", true),
      card("other", "someone", "2026-04-01T00:00:00Z"),
    ];
    expect(pickOwnerFeatured(cards, [{ badge: "owner", channel_handle: "OWNER" }])?.id).toBe("new");
    expect(pickOwnerFeatured(cards, [])).toBeNull();
  });
});
