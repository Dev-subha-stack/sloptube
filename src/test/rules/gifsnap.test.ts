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
