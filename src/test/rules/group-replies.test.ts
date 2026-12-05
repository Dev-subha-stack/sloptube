import { describe, expect, it } from "vitest";
import { groupErrorText, groupMessageActions } from "@/lib/messages/rules";
import { threadPostComments } from "@/lib/posts/rules";

describe("group message actions", () => {
  it("lets the sender reply, react, edit and delete", () => {
    expect(groupMessageActions({ mine: true, canManage: false, deleted: false })).toEqual({ reply: true, react: true, edit: true, remove: true });
  });
  it("lets other members reply and react only", () => {
    expect(groupMessageActions({ mine: false, canManage: false, deleted: false })).toEqual({ reply: true, react: true, edit: false, remove: false });
  });
  it("lets a group manager delete but not edit someone else's message", () => {
    expect(groupMessageActions({ mine: false, canManage: true, deleted: false })).toMatchObject({ edit: false, remove: true });
  });
  it("allows nothing on a deleted message", () => {
    expect(groupMessageActions({ mine: true, canManage: true, deleted: true })).toEqual({ reply: false, react: false, edit: false, remove: false });
  });
  it("explains a reply to a message from another group", () => {
    expect(groupErrorText("group_bad_reply")).toBe("You can only reply to messages in this group.");
  });
});

describe("post comment replies", () => {
  it("puts replies under the comment they answer", () => {
    const rows = [
      { id: "a", parent_id: null },
      { id: "b", parent_id: "a" },
      { id: "c", parent_id: null },
      { id: "d", parent_id: "a" },
    ];
    const threads = threadPostComments(rows);
    expect(threads.map((t) => t.comment.id)).toEqual(["a", "c"]);
    expect(threads[0]?.replies.map((r) => r.id)).toEqual(["b", "d"]);
    expect(threads[1]?.replies).toEqual([]);
  });
});
