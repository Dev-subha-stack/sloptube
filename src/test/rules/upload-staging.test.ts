import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  compress: vi.fn(),
  frames: vi.fn(),
  poster: vi.fn(),
  parts: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock("@/lib/shorts/probe", () => ({ probeVideoFile: async () => null }));
vi.mock("@/lib/upload/compress", () => ({
  CompressCancelled: class extends Error {},
  compressVideo: mocks.compress,
  grabFrames: mocks.frames,
  posterAndMeta: mocks.poster,
}));
vi.mock("@/lib/upload/parts", () => ({
  UploadCancelled: class extends Error {},
  SpeedMeter: class { add() { return 0; } },
  uploadParts: mocks.parts,
  xhrPutPart: vi.fn(),
}));
vi.mock("@/lib/store/session", () => ({ useSession: { getState: () => ({ flags: {} }) } }));
vi.mock("@/lib/studio/customThumbnail", () => ({ saveCustomThumbnail: vi.fn() }));

import { useUpload } from "@/lib/store/upload";
import { MAX_UPLOAD_BYTES } from "@/lib/upload/rules";

function video(size = 10) {
  const file = new File(["video"], "clip.mp4", { type: "video/mp4" });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

beforeEach(() => {
  useUpload.getState().reset();
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: [{ upload_limit_bytes: MAX_UPLOAD_BYTES }] });
  mocks.frames.mockResolvedValue([]);
  mocks.poster.mockResolvedValue({ thumbnail: null, durationS: 1, width: 10, height: 10 });
  mocks.parts.mockResolvedValue([{ partNumber: 1, etag: "test" }]);
  mocks.fetch.mockImplementation(async (path: string) => ({
    ok: true,
    json: async () => path.endsWith("/sign")
      ? { videoId: "video", uploadId: "upload", parts: [] }
      : { watchUrl: "/watch/video", status: "ready" },
  }));
  vi.stubGlobal("fetch", mocks.fetch);
});

describe("video upload staging", () => {
  it("keeps selection local until Upload is pressed, then sends the original file", async () => {
    const file = video();
    useUpload.getState().pick(file);
    expect(useUpload.getState().phase).toBe("selected");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.compress).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
    useUpload.getState().setDetails({ title: "My clip" });
    useUpload.getState().start();
    await vi.waitFor(() => expect(useUpload.getState().phase).toBe("done"));
    expect(mocks.compress).not.toHaveBeenCalled();
    expect(mocks.parts).toHaveBeenCalledWith(expect.objectContaining({ file }));
    expect(mocks.fetch).toHaveBeenCalledWith("/api/upload/sign", expect.objectContaining({ body: expect.stringContaining("My clip") }));
  });

  it("keeps an oversized file selected until compression is explicitly allowed", async () => {
    const file = video(MAX_UPLOAD_BYTES + 1);
    useUpload.getState().pick(file);
    useUpload.getState().start();
    await vi.waitFor(() => expect(useUpload.getState().phase).toBe("selected"));
    expect(useUpload.getState().notice).toContain("exceeds");
    expect(mocks.compress).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
    const smaller = video();
    mocks.compress.mockResolvedValue({ file: smaller, compressed: true, originalBytes: file.size });
    useUpload.getState().setAllowCompression(true);
    useUpload.getState().start();
    await vi.waitFor(() => expect(useUpload.getState().phase).toBe("done"));
    expect(mocks.compress).toHaveBeenCalledOnce();
    expect(mocks.parts).toHaveBeenCalledWith(expect.objectContaining({ file: smaller }));
  });
});
