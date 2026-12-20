import { describe, expect, it } from "vitest";
import {
  isGifProviderUrl,
  isKlipyGifUrl,
  parseKlipyFavorites,
  parseKlipyGifs,
} from "@/lib/gifs/safe";
import { groupErrorText } from "@/lib/messages/rules";
import { richParts } from "@/lib/text/linkify";

const KLIPY_GIF = "https://static.klipy.com/gifs/waving-hi.webp";

describe("KLIPY GIFs and legacy Gifsnap links", () => {
  it("accepts only secure KLIPY media hosts for new provider URLs", () => {
    expect(isKlipyGifUrl(KLIPY_GIF)).toBe(true);
    expect(isKlipyGifUrl("https://static1.klipy.com/gifs/a.gif?width=320")).toBe(true);
    expect(isKlipyGifUrl("https://static2.klipy.com/gifs/a.webp")).toBe(true);
    expect(isKlipyGifUrl("https://static.klipy.com.evil.example/gifs/a.gif")).toBe(false);
    expect(isKlipyGifUrl("https://media.klipy.com/gifs/a.gif")).toBe(false);
    expect(isKlipyGifUrl("http://static.klipy.com/gifs/a.gif")).toBe(false);
  });

  it("maps the nested KLIPY response in provider order and keeps original URLs", () => {
    const items = parseKlipyGifs({
      result: true,
      data: {
        data: [
          {
            slug: "wave",
            title: "Wave hello",
            file: {
              hd: { gif: { url: "https://static.klipy.com/gifs/wave.gif", width: 640, height: 480 } },
              sm: { webp: { url: "https://static1.klipy.com/gifs/wave-preview.webp", width: 240, height: 180 } },
            },
          },
          {
            slug: "laugh",
            title: "Laugh",
            file: {
              md: { webp: { url: "https://static2.klipy.com/gifs/laugh.webp", width: 320, height: 240 } },
            },
          },
        ],
      },
    });

    expect(items.map((item) => item.id)).toEqual(["wave", "laugh"]);
    expect(items[0]).toEqual({
      id: "wave",
      title: "Wave hello",
      url: "https://static.klipy.com/gifs/wave.gif",
      preview_url: "https://static1.klipy.com/gifs/wave-preview.webp",
      width: 640,
      height: 480,
    });
    expect(items[1]?.url).toBe("https://static2.klipy.com/gifs/laugh.webp");
  });

  it("does not render untrusted media hosts", () => {
    expect(parseKlipyGifs({
      result: true,
      data: { data: [{ slug: "bad", title: "Bad", file: { hd: { gif: { url: "https://evil.example/a.gif" } } } }] },
    })).toEqual([]);
  });

  it("parses only safe, unique favourites from browser storage", () => {
    const item = {
      id: "wave",
      title: "Wave",
      url: "https://static.klipy.com/gifs/wave.gif",
      preview_url: "https://static1.klipy.com/gifs/wave-preview.webp",
      width: 640,
      height: 480,
    };
    expect(parseKlipyFavorites([item, item, { ...item, id: "bad", url: "https://evil.example/a.gif" }])).toEqual([item]);
    expect(parseKlipyFavorites("not an array")).toEqual([]);
  });

  it("renders KLIPY and old Gifsnap media as GIFs but rejects lookalike hosts", () => {
    const old = "https://media.gifsnap.com/gifs/waving-hi-19.webp";
    expect(isGifProviderUrl(KLIPY_GIF)).toBe(true);
    expect(isGifProviderUrl(old)).toBe(true);
    expect(richParts("hi " + KLIPY_GIF)[1]).toEqual({ kind: "gif", src: KLIPY_GIF });
    expect(richParts("hi " + old)[1]).toEqual({ kind: "gif", src: old });
    expect(richParts("https://static.klipy.com.evil.example/gifs/a.gif")[0]?.kind).toBe("link");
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
    expect(rankByScore([{ id: "a" }, { id: "b" }, { id: "c" }], [{ video_id: "b", score: 9 }, { video_id: "a", score: 2 }]).map((card) => card.id)).toEqual(["b", "a", "c"]);
  });
});
