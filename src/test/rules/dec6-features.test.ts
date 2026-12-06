import { describe, expect, it } from "vitest";
import { collabErrorText, dmMedia, dmSendProblem, gifProblem } from "@/lib/messages/rules";
import { cleanHashtag, gifPath, isTrustedLink, richParts, youtubeId } from "@/lib/text/linkify";

describe("external links", () => {
  it("opens sloptube and YouTube links without asking", () => {
    expect(isTrustedLink("/watch?v=1", "sloptube.lovable.app")).toBe(true);
    expect(isTrustedLink("https://sloptube.lovable.app/trending", "localhost:8080")).toBe(true);
    expect(isTrustedLink("https://www.youtube.com/watch?v=abc", "sloptube.lovable.app")).toBe(true);
    expect(isTrustedLink("https://youtu.be/abc", "sloptube.lovable.app")).toBe(true);
  });
  it("asks before every other site", () => {
    expect(isTrustedLink("https://www.patreon.com/cw/sloptube", "sloptube.lovable.app")).toBe(false);
    expect(isTrustedLink("https://notyoutube.com/x", "sloptube.lovable.app")).toBe(false);
    expect(isTrustedLink("https://youtube.com.evil.io/x", "sloptube.lovable.app")).toBe(false);
  });
});

describe("hashtags and GIFs in text", () => {
  it("turns #tags into hashtag links", () => {
    expect(richParts("new #Minecraft build")).toEqual([
      { kind: "text", text: "new " },
      { kind: "tag", text: "#Minecraft", tag: "minecraft" },
      { kind: "text", text: " build" },
    ]);
  });
  it("leaves numbers and link fragments alone", () => {
    expect(richParts("I am #1").some((p) => p.kind === "tag")).toBe(false);
    expect(richParts("https://example.com/page#top").some((p) => p.kind === "tag")).toBe(false);
    expect(cleanHashtag("#a")).toBeNull();
  });
  it("shows an uploaded GIF link as a picture from this site", () => {
    const link = "https://anything.example/api/public/images/gifs/11111111-1111-1111-1111-111111111111/1765000000000.gif";
    expect(richParts(`look ${link}`)[1]).toEqual({ kind: "gif", src: "/api/public/images/gifs/11111111-1111-1111-1111-111111111111/1765000000000.gif" });
    expect(gifPath("https://example.com/cat.gif")).toBeNull();
  });
  it("takes GIFs up to 8 MB only", () => {
    expect(gifProblem({ type: "image/gif", size: 8 * 1024 * 1024 })).toBeNull();
    expect(gifProblem({ type: "image/gif", size: 8 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(gifProblem({ type: "image/png", size: 10 })).not.toBeNull();
  });
});

describe("message attachments", () => {
  it("takes pictures, GIFs and videos up to 25 MB", () => {
    expect(dmMedia({ type: "image/gif", size: 1000 })).toMatchObject({ ok: true, kind: "image", ext: "gif" });
    expect(dmMedia({ type: "video/mp4", size: 25 * 1024 * 1024 })).toMatchObject({ ok: true, kind: "video" });
    expect(dmMedia({ type: "video/mp4", size: 25 * 1024 * 1024 + 1 }).ok).toBe(false);
    expect(dmMedia({ type: "application/pdf", size: 10 }).ok).toBe(false);
  });
  it("lets an attachment go without text, but not an empty message", () => {
    expect(dmSendProblem("", true)).toBeNull();
    expect(dmSendProblem("  ", false)).toBe("Write a message first.");
  });
});

describe("collaborations and live", () => {
  it("explains the 5 collaborator limit and self invites", () => {
    expect(collabErrorText("collab_limit")).toBe("A video can have up to 5 collaborators.");
    expect(collabErrorText("collab_self")).toBe("You can't invite your own channel.");
  });
  it("reads the video id from YouTube live links", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtube.com/live/dQw4w9WgXcQ?feature=share")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://vimeo.com/123")).toBeNull();
  });
});
