import { describe, expect, it, vi } from "vitest";
import { createReadRetryFetch } from "@/lib/rpc-fetch";

describe("read-only RPC recovery", () => {
  it("recovers a failed GET without dropping authorization", async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(new Response("ok"));
    const init = { method: "GET", headers: { Authorization: "Bearer test-token" } };
    const pause = vi.fn().mockResolvedValue(undefined);
    expect(await (await createReadRetryFetch(transport, pause)("/read", init)).text()).toBe("ok");
    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport).toHaveBeenLastCalledWith("/read", init);
    expect(pause).toHaveBeenCalledWith(300);
  });

  it("limits persistent network failures to three attempts", async () => {
    const error = new TypeError("Failed to fetch");
    const transport = vi.fn<typeof fetch>().mockRejectedValue(error);
    await expect(createReadRetryFetch(transport, async () => {})("/read")).rejects.toBe(error);
    expect(transport).toHaveBeenCalledTimes(3);
  });

  it("never replays a POST that could have already changed data", async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(createReadRetryFetch(transport)("/write", { method: "POST" })).rejects.toThrow("Failed to fetch");
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("does not retry authentication or validation responses", async () => {
    for (const status of [400, 401, 403, 500]) {
      const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
      expect((await createReadRetryFetch(transport)("/read")).status).toBe(status);
      expect(transport).toHaveBeenCalledTimes(1);
    }
  });

  it("recovers a temporary unavailable response", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValue(new Response("ok"));
    expect((await createReadRetryFetch(transport, async () => {})("/read")).status).toBe(200);
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it("does not retry a cancelled request", async () => {
    const controller = new AbortController();
    const transport = vi.fn<typeof fetch>().mockImplementation(async () => {
      controller.abort();
      throw new TypeError("Failed to fetch");
    });
    await expect(createReadRetryFetch(transport)("/read", { signal: controller.signal })).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(1);
  });
});