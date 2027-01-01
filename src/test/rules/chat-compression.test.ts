import { describe, expect, it, vi } from "vitest";
import { planChatCompression } from "@/lib/messages/chatCompressionPlan";
import { compressChatMedia } from "@/lib/messages/compressMedia";
import { CHAT_COMPRESS_THRESHOLD_BYTES, chatMediaPick, dmMedia } from "@/lib/messages/rules";

const MB = 1024 * 1024;

describe("fast chat compression", () => {
  it("sends files up to 50 MB without decoding and attempts compression above it", async () => {
    const decode = vi.fn().mockRejectedValue(new Error("test decode"));
    vi.stubGlobal("createImageBitmap", decode);
    try {
      const file = new File(["image"], "photo.jpg", { type: "image/jpeg" });
      Object.defineProperty(file, "size", { value: CHAT_COMPRESS_THRESHOLD_BYTES });
      expect(await compressChatMedia(file)).toBe(file);
      expect(decode).not.toHaveBeenCalled();
      const large = new File(["image"], "photo.jpg", { type: "image/jpeg" });
      Object.defineProperty(large, "size", { value: CHAT_COMPRESS_THRESHOLD_BYTES + 1 });
      await compressChatMedia(large);
      expect(decode).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("accepts attachments through 50 MB and rejects larger results", () => {
    expect(dmMedia({ type: "video/mp4", size: 50 * MB }).ok).toBe(true);
    expect(dmMedia({ type: "video/mp4", size: 50 * MB + 1 }).ok).toBe(false);
    expect(chatMediaPick({ type: "image/gif", size: 50 * MB })).toBeNull();
    expect(chatMediaPick({ type: "image/gif", size: 50 * MB + 1 })).not.toBeNull();
    expect(chatMediaPick({ type: "video/mp4", size: 100 * MB })).toBeNull();
  });

  it("caps landscape and portrait video work without upscaling", () => {
    const landscape = planChatCompression(
      { width: 3840, height: 2160, fps: 60, durationS: 10 },
      25 * MB,
    );
    const portrait = planChatCompression(
      { width: 1080, height: 1920, fps: 60, durationS: 10 },
      25 * MB,
    );
    const small = planChatCompression({ width: 640, height: 360, fps: 24, durationS: 10 }, 25 * MB);
    expect(landscape.width).toBeLessThanOrEqual(960);
    expect(landscape.height).toBeLessThanOrEqual(540);
    expect(landscape.frameRate).toBe(24);
    expect(portrait.width).toBeLessThanOrEqual(540);
    expect(portrait.height).toBeLessThanOrEqual(960);
    expect(small.width).toBeLessThanOrEqual(640);
    expect(small.height).toBeLessThanOrEqual(360);
    expect(small.frameRate).toBe(24);
  });

  it("keeps the estimated output within the attachment budget", () => {
    const plan = planChatCompression(
      { width: 1920, height: 1080, fps: null, durationS: 300 },
      25 * MB,
    );
    expect(plan.fits).toBe(true);
    expect(plan.estimatedBytes).toBeLessThanOrEqual(25 * MB);
  });
});
