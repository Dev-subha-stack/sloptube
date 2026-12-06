"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { collabErrorText } from "@/lib/messages/rules";
import { useSession } from "@/lib/store/session";
import { timeAgo } from "@/lib/watch/format";

type Collab = { channel_id: string; handle: string; name: string; avatar_url: string | null; status: "pending" | "accepted" | "declined" };

/** Watch page: the channels that made this video together with its owner. */
export function VideoCollaborators({ videoId }: { videoId: string }) {
  const [list, setList] = useState<Collab[]>([]);
  useEffect(() => {
    let live = true;
    void supabase.rpc("video_collabs", { _video: videoId }).then(({ data }) => {
      if (live) setList(((data ?? []) as Collab[]).filter((c) => c.status === "accepted"));
    });
    return () => {
      live = false;
    };
  }, [videoId]);
  if (list.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 tab:ml-16" data-video-collaborators>
      <span className="text-[13px] text-text-2">In collaboration with</span>
      {list.map((c) => (
        <Link key={c.channel_id} href={`/@${c.handle}`} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hover)] py-1 pl-1 pr-3 text-[13px] font-medium text-text hover:bg-[var(--active)]">
          <Avatar name={c.name} url={c.avatar_url} size={24} />
          {c.name}
        </Link>
      ))}
    </div>
  );
}

const STATUS: Record<Collab["status"], string> = { pending: "Invited", accepted: "Collaborator", declined: "Declined" };

/** Studio video page: invite other channels to this video and see who accepted. */
export function CollabEditor({ videoId }: { videoId: string }) {
  const [list, setList] = useState<Collab[]>([]);
  const [handle, setHandle] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("video_collabs", { _video: videoId });
    setList((data ?? []) as Collab[]);
  }, [videoId]);
  useEffect(() => {
    void load();
  }, [load]);

  async function invite(e: FormEvent) {
    e.preventDefault();
    const h = handle.trim();
    if (!h || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("collab_invite", { _video: videoId, _handle: h });
    setBusy(false);
    if (error) return setNote(collabErrorText(error.message));
    setHandle("");
    setNote(`Invitation sent to @${h.replace(/^@/, "")}. They show on the video once they accept.`);
    void load();
  }

  async function remove(c: Collab) {
    const { error } = await supabase.rpc("collab_remove", { _video: videoId, _channel: c.channel_id });
    setNote(error ? collabErrorText(error.message) : null);
    void load();
  }

  return (
    <div data-collab-editor>
      {list.length > 0 && (
        <ul className="mb-3 space-y-2">
          {list.map((c) => (
            <li key={c.channel_id} className="flex items-center gap-3 text-[14px] text-text">
              <Avatar name={c.name} url={c.avatar_url} size={28} />
              <span className="min-w-0 flex-1 truncate">
                {c.name} <span className="text-text-2">@{c.handle}</span>
              </span>
              <span className="text-[12px] text-text-2" data-collab-status={c.status}>
                {STATUS[c.status]}
              </span>
              <button type="button" onClick={() => void remove(c)} className="btn-text !px-2">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={invite} className="flex gap-2">
        <input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="@channel handle"
          aria-label="Channel to invite"
          maxLength={60}
          className="block h-9 min-w-0 flex-1 rounded-[4px] border border-[var(--input-border)] bg-transparent px-3 text-[14px] text-text outline-none focus:border-[var(--focus)]"
          data-collab-handle
        />
        <button type="submit" disabled={busy || !handle.trim()} className="btn-blue shrink-0">
          Invite
        </button>
      </form>
      {note && (
        <p className="mt-2 text-[13px] text-text-2" role="status" data-collab-note>
          {note}
        </p>
      )}
    </div>
  );
}

type Invite = { video_id: string; title: string; status: "pending" | "accepted"; created_at: string; from_handle: string; from_name: string; visibility: string };

/** /collabs: invitations other channels sent you, and the videos you collaborate on. */
export function CollabsView() {
  const user = useSession((s) => s.user);
  const loaded = useSession((s) => s.loaded);
  const [list, setList] = useState<Invite[] | null>(null);
  const [myChannel, setMyChannel] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const [{ data }, { data: ch }] = await Promise.all([supabase.rpc("my_collabs"), supabase.from("channels").select("id").eq("owner_id", user.id).maybeSingle()]);
    setList((data ?? []) as Invite[]);
    setMyChannel((ch as { id: string } | null)?.id ?? null);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);

  if (loaded && !user) {
    return (
      <div className="px-6 py-16 text-center">
        <h1 className="text-[20px] font-medium text-text">Collaborations</h1>
        <p className="mt-2 text-[14px] text-text-2">Sign in to see invitations to collaborate on videos.</p>
        <Link href="/login?next=/collabs" className="btn-blue mt-4 inline-flex">
          Sign in
        </Link>
      </div>
    );
  }

  async function respond(i: Invite, accept: boolean) {
    const { error } = await supabase.rpc("collab_respond", { _video: i.video_id, _accept: accept });
    setNote(error ? collabErrorText(error.message) : null);
    void load();
  }
  async function leave(i: Invite) {
    if (!myChannel) return;
    const { error } = await supabase.rpc("collab_remove", { _video: i.video_id, _channel: myChannel });
    setNote(error ? collabErrorText(error.message) : null);
    void load();
  }

  return (
    <div className="mx-auto max-w-[820px] px-4 py-6" data-collabs>
      <h1 className="text-[20px] font-medium text-text">Collaborations</h1>
      <p className="mt-1 text-[14px] text-text-2">
        When another channel invites you to a video, accept it here and your channel shows on that video. To invite someone to your own video, open it in{" "}
        <Link href="/studio/videos" className="text-[var(--link)]">
          Studio
        </Link>{" "}
        and use Collaborators.
      </p>
      {note && <p className="mt-3 text-[13px] text-[var(--error)]">{note}</p>}
      {list === null ? (
        <p className="mt-6 text-[14px] text-text-2">Loading...</p>
      ) : list.length === 0 ? (
        <p className="mt-6 rounded-xl border border-divider bg-surface p-6 text-center text-[14px] text-text-2">No invitations yet.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {list.map((i) => (
            <li key={i.video_id} className="rounded-xl border border-divider bg-surface p-4" data-collab-invite={i.status}>
              <p className="text-[15px] font-medium text-text">{i.title}</p>
              <p className="mt-0.5 text-[13px] text-text-2">
                From{" "}
                <Link href={`/@${i.from_handle}`} className="text-[var(--link)]">
                  {i.from_name}
                </Link>{" "}
                · {timeAgo(i.created_at)} · {i.status === "pending" ? "Waiting for your answer" : "You're a collaborator"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {i.status === "pending" ? (
                  <>
                    <button type="button" onClick={() => void respond(i, true)} className="btn-blue">
                      Accept
                    </button>
                    <button type="button" onClick={() => void respond(i, false)} className="btn-text">
                      Decline
                    </button>
                  </>
                ) : (
                  <>
                    {i.visibility !== "private" && (
                      <Link href={`/watch?v=${i.video_id}`} className="btn-blue">
                        Watch
                      </Link>
                    )}
                    <button type="button" onClick={() => void leave(i)} className="btn-text">
                      Leave
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
