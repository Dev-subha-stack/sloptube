import { describe, expect, it } from "vitest";
import { gifTextBlocked, isSnapGifUrl, safeGifs, type SnapGif } from "@/lib/gifs/safe";
import { groupErrorText } from "@/lib/messages/rules";
import { richParts } from "@/lib/text/linkify";

const gif = (title: string, url = "https://media.gifsnap.com/gifs/waving-hi-19.webp"): SnapGif => ({ id: "x", title, url, preview_url: url, width: 1, height: 1 });

describe("Gifsnap GIFs: no NSFW", () => {
  it("refuses adult searches and allows ordinary ones", () => {
    for (const q of ["porn", "NSFW", "sexy dance", "hentai", "xxxvideos"]) expect(gifTextBlocked(q)).toBe(true);
    for (const q of ["hello", "cat", "class", "happy birthday", "bass guitar"]) expect(gifTextBlocked(q)).toBe(false);
  });
  it("drops results with adult titles, and anything not hosted by Gifsnap", () => {
    const out = safeGifs([gif("Cartoon Sloth Waving Hello"), gif("Pornhub Intro", "https://media.gifsnap.com/gifs/a.gif"), gif("Cat", "https://evil.example/cat.gif")]);
    expect(out.map((g) => g.title)).toEqual(["Cartoon Sloth Waving Hello"]);
  });
  it("shows a Gifsnap link as a GIF, and other picture links as plain links", () => {
    const url = "https://media.gifsnap.com/gifs/giphy_5YhsREVV1OuO5PpMcR.gif";
    expect(isSnapGifUrl(url)).toBe(true);
    expect(richParts(`hi ${url}`)[1]).toEqual({ kind: "gif", src: url });
    expect(richParts("https://media.gifsnap.com.evil.example/gifs/a.gif")[0]?.kind).toBe("link");
  });
  it("explains that Community chat media is for Slop+ members", () => {
    expect(groupErrorText("group_media_slop_plus")).toContain("Slop+");
  });
});

import { canSendGroupMedia, chatImagePlan, chatMediaPick, mentionQuery } from "@/lib/messages/rules";
import { rankByScore } from "@/lib/feed/score";

describe("chat media, pings and Home order", () => {
  it("lets only Slop+ members (and admins) send media in the Community chat; everyone in the Slop+ Lounge and own groups", () => {
    expect(canSendGroupMedia("global_all", { slopPlus: false, admin: false })).toBe(false);
    expect(canSendGroupMedia("global_all", { slopPlus: true, admin: false })).toBe(true);
    expect(canSendGroupMedia("global_slop_plus", { slopPlus: true, admin: false })).toBe(true);
    expect(canSendGroupMedia("user", { slopPlus: false, admin: false })).toBe(true);
  });
  it("shrinks big chat pictures and never enlarges small ones", () => {
    expect(chatImagePlan(4000, 2000)).toEqual({ width: 1920, height: 960 });
    expect(chatImagePlan(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it("accepts a big video to compress but not other files", () => {
    expect(chatMediaPick({ type: "video/mp4", size: 120 * 1024 * 1024 })).toBeNull();
    expect(chatMediaPick({ type: "application/pdf", size: 10 })).not.toBeNull();
  });
  it("finds the @name being typed and turns @username into a ping", () => {
    expect(mentionQuery("hey @sub")).toBe("sub");
    expect(mentionQuery("mail a@b")).toBeNull();
    expect(richParts("hi @Subha_1 ok")[1]).toEqual({ kind: "mention", text: "@Subha_1", name: "subha_1" });
  });
  it("orders Home by score, highest first", () => {
    expect(rankByScore([{ id: "a" }, { id: "b" }, { id: "c" }], [{ video_id: "b", score: 9 }, { video_id: "a", score: 2 }]).map((c) => c.id)).toEqual(["b", "a", "c"]);
  });
});
