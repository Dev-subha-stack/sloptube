import { describe, expect, it, vi } from "vitest";
import { keepChatOriginal, planChatCompression } from "@/lib/messages/chatCompressionPlan";
import { compressChatMedia } from "@/lib/messages/compressMedia";

const MB = 1024 * 1024;

describe("fast chat compression", () => {
  it("sends small supported files and GIFs without decoding", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    try {
      const file = new File(["image"], "photo.jpg", { type: "image/jpeg" });
      expect(await compressChatMedia(file)).toBe(file);
      expect(decode).not.toHaveBeenCalled();
      expect(keepChatOriginal({ type: "video/mp4", size: 8 * MB })).toBe(true);
      expect(keepChatOriginal({ type: "video/webm", size: 8 * MB + 1 })).toBe(false);
      expect(keepChatOriginal({ type: "video/quicktime", size: 1000 })).toBe(false);
      expect(keepChatOriginal({ type: "image/gif", size: 10 * MB })).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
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
    expect(landscape.width).toBeLessThanOrEqual(1280);
    expect(landscape.height).toBeLessThanOrEqual(720);
    expect(landscape.frameRate).toBe(30);
    expect(portrait.width).toBeLessThanOrEqual(720);
    expect(portrait.height).toBeLessThanOrEqual(1280);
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
