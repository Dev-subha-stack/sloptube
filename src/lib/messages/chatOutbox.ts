"use client";

import { useCallback, useState, type Dispatch, type SetStateAction } from "react";
import { create } from "zustand";

type ChatDraft = { draft: string; attachment: File | null; replyId: string | null };
const emptyDraft: ChatDraft = { draft: "", attachment: null, replyId: null };

/** Keep each conversation's composer independent while switching chats. */
export function useChatDraft(scope: string | null) {
  const [drafts, setDrafts] = useState<Record<string, ChatDraft>>({});
  const setField = useCallback(
    <K extends keyof ChatDraft>(key: K, value: SetStateAction<ChatDraft[K]>) => {
      if (!scope) return;
      setDrafts((current) => {
        const draft = current[scope] ?? emptyDraft;
        const next =
          typeof value === "function"
            ? (value as (previous: ChatDraft[K]) => ChatDraft[K])(draft[key])
            : value;
        return { ...current, [scope]: { ...draft, [key]: next } };
      });
    },
    [scope],
  );
  const setDraft: Dispatch<SetStateAction<string>> = useCallback(
    (value) => setField("draft", value),
    [setField],
  );
  const setAttachment: Dispatch<SetStateAction<File | null>> = useCallback(
    (value) => setField("attachment", value),
    [setField],
  );
  const setReplyId: Dispatch<SetStateAction<string | null>> = useCallback(
    (value) => setField("replyId", value),
    [setField],
  );
  const clearDraft = useCallback(() => {
    if (scope) setDrafts((current) => ({ ...current, [scope]: emptyDraft }));
  }, [scope]);
  return {
    ...(scope ? (drafts[scope] ?? emptyDraft) : emptyDraft),
    setDraft,
    setAttachment,
    setReplyId,
    clearDraft,
  };
}

type SendTask = (report: (status: string) => void) => Promise<void>;
export type ChatSendJob = {
  id: string;
  scope: string;
  label: string;
  status: string;
  error: string | null;
  task: SendTask;
};
type Outbox = {
  jobs: Record<string, ChatSendJob>;
  enqueue: (scope: string, label: string, task: SendTask) => void;
  retry: (id: string) => void;
  dismiss: (id: string) => void;
};
let sequence = 0;

/** Sends continue across navigation and never lock another conversation's composer. */
export const useChatOutbox = create<Outbox>((set, get) => {
  const update = (id: string, changes: Partial<ChatSendJob>) =>
    set((state) => {
      const job = state.jobs[id];
      return job ? { jobs: { ...state.jobs, [id]: { ...job, ...changes } } } : state;
    });
  const remove = (id: string) =>
    set((state) => {
      const jobs = { ...state.jobs };
      delete jobs[id];
      return { jobs };
    });
  const execute = async (id: string) => {
    const job = get().jobs[id];
    if (!job) return;
    update(id, { status: "Sending...", error: null });
    try {
      await job.task((status) => update(id, { status }));
      remove(id);
    } catch (error) {
      update(id, {
        status: "",
        error: error instanceof Error ? error.message : "The message could not be sent. Try again.",
      });
    }
  };
  return {
    jobs: {},
    enqueue: (scope, label, task) => {
      const id = String(++sequence);
      set((state) => ({
        jobs: {
          ...state.jobs,
          [id]: { id, scope, label, status: "Sending...", error: null, task },
        },
      }));
      void execute(id);
    },
    retry: (id) => {
      if (get().jobs[id]?.error) void execute(id);
    },
    dismiss: (id) => {
      if (get().jobs[id]?.error) remove(id);
    },
  };
});
