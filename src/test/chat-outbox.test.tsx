import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useChatDraft, useChatOutbox } from "@/lib/messages/chatOutbox";

afterEach(() => useChatOutbox.setState({ jobs: {} }));

describe("chat outbox", () => {
  it("sends another conversation while an upload is pending", async () => {
    let finishUpload!: () => void;
    const upload = new Promise<void>((resolve) => {
      finishUpload = resolve;
    });
    const { enqueue } = useChatOutbox.getState();
    enqueue("dm:one", "photo", async (report) => {
      report("Uploading attachment...");
      await upload;
    });
    const second = vi.fn(async () => {});
    enqueue("group:two", "hello", second);
    await vi.waitFor(() => expect(second).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(Object.values(useChatOutbox.getState().jobs)).toHaveLength(1));
    expect(Object.values(useChatOutbox.getState().jobs)[0]).toMatchObject({
      scope: "dm:one",
      status: "Uploading attachment...",
    });
    finishUpload();
    await vi.waitFor(() => expect(useChatOutbox.getState().jobs).toEqual({}));
  });

  it("retains failed sends for retry or dismissal", async () => {
    const task = vi
      .fn()
      .mockRejectedValueOnce(new Error("Upload failed"))
      .mockResolvedValueOnce(undefined);
    useChatOutbox.getState().enqueue("group:one", "photo", task);
    await vi.waitFor(() =>
      expect(Object.values(useChatOutbox.getState().jobs)[0]?.error).toBe("Upload failed"),
    );
    const id = Object.keys(useChatOutbox.getState().jobs)[0];
    useChatOutbox.getState().retry(id);
    await vi.waitFor(() => expect(useChatOutbox.getState().jobs).toEqual({}));
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("keeps drafts and replies in their own conversations", () => {
    const { result, rerender } = renderHook(({ scope }) => useChatDraft(scope), {
      initialProps: { scope: "dm:one" },
    });
    act(() => {
      result.current.setDraft("first");
      result.current.setReplyId("reply");
    });
    rerender({ scope: "dm:two" });
    expect(result.current.draft).toBe("");
    act(() => result.current.setDraft("second"));
    rerender({ scope: "dm:one" });
    expect(result.current).toMatchObject({ draft: "first", replyId: "reply" });
    act(() => result.current.clearDraft());
    rerender({ scope: "dm:two" });
    expect(result.current.draft).toBe("second");
  });
});
