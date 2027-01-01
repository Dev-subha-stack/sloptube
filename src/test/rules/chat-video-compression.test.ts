import { afterEach, describe, expect, it, vi } from "vitest";
import { compressVideo } from "@/lib/upload/compress";
import { compressChatMedia } from "@/lib/messages/compressMedia";

const mock = vi.hoisted(() => {
  const video = { displayWidth: 1920, displayHeight: 1080, computePacketStats: vi.fn() };
  const audio = { numberOfChannels: 2, getCodec: vi.fn(async () => "aac") };
  return { video, audio, metadata: vi.fn(async () => 10), duration: vi.fn(), init: vi.fn() };
});

vi.mock("mediabunny", () => ({
  ALL_FORMATS: [],
  BlobSource: class {},
  Input: class {
    async getPrimaryVideoTrack() {
      return mock.video;
    }
    async getPrimaryAudioTrack() {
      return mock.audio;
    }
    getDurationFromMetadata = mock.metadata;
    computeDuration = mock.duration;
    dispose() {}
  },
  BufferTarget: class {
    buffer = new ArrayBuffer(100);
  },
  Output: class {},
  Mp4OutputFormat: class {},
  getFirstEncodableVideoCodec: async () => "avc",
  Conversion: { init: mock.init },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("chat video encoding", () => {
  it("copies MOV tracks into MP4 without encoding for a small attachment", async () => {
    mock.init.mockResolvedValue({
      isValid: true,
      utilizedTracks: [mock.video, mock.audio],
      execute: async () => {},
    });
    const result = await compressChatMedia(
      new File(["mov"], "clip.mov", { type: "video/quicktime" }),
    );
    expect(result.type).toBe("video/mp4");
    expect(result.name).toBe("clip.mp4");
    expect(mock.init).toHaveBeenLastCalledWith(
      expect.objectContaining({ copy: { mode: "forced" } }),
    );
  });

  it("uses metadata, skips packet scans and copies AAC when possible", async () => {
    vi.stubGlobal("VideoEncoder", class {});
    Object.defineProperty(window, "VideoEncoder", { configurable: true, value: class {} });
    mock.init.mockResolvedValue({
      isValid: true,
      utilizedTracks: [mock.video, mock.audio],
      execute: async () => {},
    });
    try {
      const result = await compressVideo(
        new File([new Uint8Array(1000)], "clip.mp4", { type: "video/mp4" }),
        {
          profile: "chat",
          limitBytes: 25 * 1024 * 1024,
        },
      );
      expect(result.compressed).toBe(true);
      expect(mock.metadata).toHaveBeenCalled();
      expect(mock.duration).not.toHaveBeenCalled();
      expect(mock.video.computePacketStats).not.toHaveBeenCalled();
      expect(mock.init).toHaveBeenCalledWith(
        expect.objectContaining({
          video: expect.objectContaining({ width: 960, height: 540, frameRate: 24 }),
          audio: {},
        }),
      );
    } finally {
      Reflect.deleteProperty(window, "VideoEncoder");
    }
  });
});
