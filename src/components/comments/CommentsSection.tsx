"use client";

import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { EmojiProvider } from "@/components/emojis/EmojiContext";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { AccountCircleIcon, SortIcon } from "@/components/icons";
import { Menu } from "@/components/Menu";
import { commentsHeader, POLL_MS, type CommentSort } from "@/lib/comments/rules";
import { pillLabel } from "@/lib/comments/thread";
import type { CommentsInitial } from "@/lib/comments/types";
import { useComments } from "@/lib/store/comments";
import { useSession } from "@/lib/store/session";
import { CommentBox } from "./CommentBox";
import { CommentItem, type CommentContext } from "./CommentItem";

const SORTS: { value: CommentSort; label: string }[] = [
  { value: "top", label: "Top comments" },
  { value: "newest", label: "Newest first" },
];

function SortMenu() {
  const sort = useComments((s) => s.sort);
  const setSort = useComments((s) => s.setSort);
  return (
    <Menu
      label="Sort comments"
      width={180}
      buttonClassName="flex h-9 items-center gap-2 rounded-sm px-2 text-[14px] font-medium uppercase tracking-[0.007px] text-text-2 hover:text-text"
      button={
        <span className="flex items-center gap-2" data-sort-button>
          <SortIcon className="h-6 w-6 text-icon" />
          Sort by
        </span>
      }
    >
      {(close) => (
        <div role="none" data-sort-menu>
          {SORTS.map((s) => (
            <button
              key={s.value}
              type="button"
              role="menuitemradio"
              aria-checked={sort === s.value}
              data-sort={s.value}
              onClick={() => {
                close();
                void setSort(s.value);
              }}
              className={`flex h-12 w-full items-center px-4 text-left text-[14px] text-text hover:bg-hover ${sort === s.value ? "bg-active" : ""}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </Menu>
  );
}

function Skeleton() {
  return (
    <div className="mt-4 flex gap-4" aria-hidden data-comments-loading>
      <span className="h-10 w-10 shrink-0 rounded-full bg-skeleton" />
      <div className="flex-1 pt-1">
        <div className="h-3 w-40 rounded-sm bg-skeleton" />
        <div className="mt-2 h-3 w-4/5 rounded-sm bg-skeleton" />
      </div>
    </div>
  );
}

/** The comments section, server rendered with the first page, below the description. */
export function CommentsSection({
  videoId,
  initial,
  channel,
  embedded = false,
  onClose,
}: {
  videoId: string;
  initial: CommentsInitial;
  channel: { name: string; avatarUrl: string | null };
  /** Render directly inside a parent sheet (used by Snips). */
  embedded?: boolean;
  onClose?: () => void;
}) {
  const router = useRouter();
  const init = useComments((s) => s.init);
  const ready = useComments((s) => s.videoId === videoId);
  const thread = useComments((s) => s.thread);
  const loadingMore = useComments((s) => s.loadingMore);
  const loadMore = useComments((s) => s.loadMore);
  const poll = useComments((s) => s.poll);
  const showNew = useComments((s) => s.showNew);
  const post = useComments((s) => s.post);
  const user = useSession((s) => s.user);
  const [now, setNow] = useState(initial.now);
  const [mobileOpen, setMobileOpen] = useState(embedded);
  const sort = useComments((s) => s.sort);
  const setSort = useComments((s) => s.setSort);
  const sentinel = useRef<HTMLDivElement>(null);
  const listTop = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);

  // Start the store for this video (again after a client side video switch).
  useEffect(() => {
    init(videoId, initial);
  }, [init, videoId, initial]);

  // Keep the mobile comments sheet modal: prevent the page behind it from scrolling
  // and allow the standard Escape key to close it. Desktop rendering is unaffected.
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  // "2 days ago" moves on while the page is open (it starts from the server's clock).
  useEffect(() => {
    // The page may have been rendered (or cached) a while ago: use this device's clock now.
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // A notification link (?lc=<comment id>): scroll to that comment and light it up.
  useEffect(() => {
    if (!ready) return;
    const lc = new URLSearchParams(window.location.search).get("lc");
    if (!lc || !/^[0-9a-f-]{36}$/i.test(lc)) return;
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-comment="${lc}"]`) ?? listTop.current;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("comment-highlight");
      setTimeout(() => el.classList.remove("comment-highlight"), 4000);
    }, 300);
    return () => clearTimeout(t);
  }, [ready]);

  // The new comments poll, only while the tab is visible.
  useEffect(() => {
    if (!ready || initial.mode === "off") return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [ready, poll, initial.mode]);

  // Infinite scroll of top level comments.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !ready) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void loadMore();
    }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ready, loadMore, thread.next]);

  const signIn = () => {
    const here = window.location.pathname + window.location.search;
    router.push(`/login?next=${encodeURIComponent(here)}`);
  };
  const signedIn = initial.signedIn && user !== null;
  const viewer = useMemo(
    () => (user ? { handle: user.channelHandle ?? user.username, name: user.displayName, avatarUrl: user.avatarUrl } : null),
    [user],
  );
  const ctx: CommentContext = { isOwner: initial.isOwner, signedIn: initial.signedIn, viewer, channel, now, signIn };

  // Before the store has this video, show the server's first page as is.
  const view = ready ? thread : { ...thread, count: initial.count, top: initial.page.comments, next: initial.page.next, held: [] };
  const pill = pillLabel(view.held.length);
  const off = initial.mode === "off";
  const held = initial.mode === "held" && !initial.isOwner;

  // Render the open sheet in document.body so it is fixed to the viewport,
  // outside transformed page wrappers and above the site footer.
  const commentsPanel = (
    <>
        {mobileOpen && !embedded && <button type="button" aria-label="Close comments" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-[69] bg-black/60 tab:hidden" data-mobile-comments-backdrop />}
        <section className={`px-3 pb-8 pt-6 tab:px-0 ${mobileOpen ? (embedded ? "relative flex h-full min-h-0 flex-col overflow-hidden bg-[#0f0f0f] text-white" : "fixed inset-x-0 top-[calc(env(safe-area-inset-top)+56px)] bottom-0 z-[70] flex flex-col overflow-hidden rounded-t-[18px] bg-[#0f0f0f] text-white shadow-[0_-8px_30px_rgba(0,0,0,0.45)] animate-in slide-in-from-bottom duration-200") : "hidden tab:block"} tab:static tab:top-auto tab:bottom-auto tab:h-auto tab:max-h-none tab:overflow-visible tab:rounded-none tab:bg-transparent tab:text-inherit tab:shadow-none tab:animate-none`} data-comments data-comments-state={off ? "turned-off" : "ready"} aria-label="Comments" aria-modal={mobileOpen ? "true" : undefined} role={mobileOpen ? "dialog" : undefined} data-mobile-comments-sheet={mobileOpen ? "open" : "closed"}>
          <button type="button" aria-label="Drag handle; swipe down to close comments" onClick={() => (embedded ? onClose?.() : setMobileOpen(false))} onTouchStart={(event) => { touchStartY.current = event.touches[0]?.clientY ?? null; }} onTouchEnd={(event) => { const start = touchStartY.current; const end = event.changedTouches[0]?.clientY; touchStartY.current = null; if (start !== null && end !== undefined && end - start > 70) (embedded ? onClose?.() : setMobileOpen(false)); }} className="mx-auto mb-3 mt-2 h-5 w-full shrink-0 touch-pan-y tab:hidden" data-mobile-comments-drag-handle><span className="mx-auto block h-1 w-10 rounded-full bg-[#5f5f5f]" /></button>
          <div className="mb-4 flex shrink-0 items-center justify-between tab:hidden"><h2 className="text-[22px] font-semibold">Comments <span className="text-[16px] font-normal text-[#aaa]">{view.count.toLocaleString("en-US")}</span></h2><div className="flex items-center gap-5"><span className="text-xl text-[#aaa]" aria-label="Comment information">ⓘ</span><button type="button" onClick={() => (embedded ? onClose?.() : setMobileOpen(false))} className="grid h-9 w-9 place-items-center text-[28px] leading-none text-white" aria-label="Close comments">×</button></div></div>
          <div className="mb-3 flex shrink-0 items-center gap-2 tab:hidden" data-mobile-comment-sorts>{(["top", "newest"] as const).map((value) => <button key={value} type="button" onClick={() => void setSort(value)} aria-pressed={sort === value} className={`rounded-full px-5 py-2 text-[14px] font-medium ${sort === value ? "bg-white text-black" : "bg-[#272727] text-white"}`}>{value === "top" ? "Top" : "Newest"}</button>)}</div>
          <div className="-mx-3 mb-4 shrink-0 bg-[#272727] px-4 py-3 text-[13px] leading-5 text-[#e5e5e5] tab:hidden">Remember to keep comments respectful by following the YouTube Community Guidelines. <span className="text-[#3ea6ff]">Learn more</span></div>
          {off ? (
            <p className="border-t border-divider pt-6 text-center text-[14px] text-text-2" data-comments-off>
              Comments are turned off.
            </p>
          ) : (
            <>
              <div className="mb-6 hidden items-center gap-6 tab:flex">
                <h2 className="text-[16px] font-normal leading-[22px] text-text" data-comments-count>
                  {commentsHeader(view.count)}
                </h2>
                <SortMenu />
              </div>
    
              <div className="hidden tab:block">
              {held ? (
                <p className="mb-6 text-[14px] text-text-2" data-comments-held>
                  The creator reviews comments before they show. Posting opens with moderation.
                </p>
              ) : initial.signedIn ? (
                <CommentBox
                  avatarName={viewer?.name ?? "You"}
                  avatarUrl={viewer?.avatarUrl}
                  onSubmit={(body) => (viewer ? post(body, null, viewer, initial.isOwner) : false)}
                />
              ) : (
                <div className="flex items-center gap-4" data-comments-signed-out>
                  <AccountCircleIcon className="h-10 w-10 shrink-0 text-icon" />
                  <button
                    type="button"
                    onClick={signIn}
                    className="min-w-0 flex-1 border-b border-divider pb-1 text-left text-[14px] leading-5 text-text-2"
                  >
                    Add a public comment...
                  </button>
                  <button type="button" onClick={signIn} className="shrink-0 rounded-sm border border-link px-3 py-1.5 text-[14px] font-medium uppercase text-link">
                    Sign in
                  </button>
                </div>
              )}
              </div>
    
              <div ref={listTop} className="scroll-mt-16" />
              {pill && (
                <div className="sticky top-16 z-10 mt-4 flex justify-center">
                  <button
                    type="button"
                    data-new-comments
                    onClick={() => {
                      showNew();
                      listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="rounded-full bg-link px-4 py-1.5 text-[13px] font-medium text-white shadow-md"
                  >
                    {pill}
                  </button>
                </div>
              )}
    
              <div data-comment-list className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
                {view.top.map((c) => (
                  <CommentItem key={c.id} comment={c} ctx={{ ...ctx, signedIn }} />
                ))}
                {view.top.length === 0 && !loadingMore && (
                  <p className="mx-auto mt-16 max-w-[280px] text-center text-[16px] text-[#aaa]" data-comments-empty>
                    No comments yet. Say something to start the conversation.
                  </p>
                )}
                {loadingMore && <Skeleton />}
                <div ref={sentinel} data-comments-sentinel={view.next ? "more" : "end"} className="h-px" />
              </div>
            </>
          )}
          {!off && <div className="sticky bottom-0 -mx-3 mt-auto shrink-0 border-t border-[#303030] bg-[#0f0f0f] px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 tab:hidden" data-mobile-comment-composer>
            {held ? <p className="pb-2 text-[13px] text-[#aaa]">Comments are awaiting creator review.</p> : initial.signedIn ? <CommentBox avatarName={viewer?.name ?? "You"} avatarUrl={viewer?.avatarUrl} onSubmit={(body) => (viewer ? post(body, null, viewer, initial.isOwner) : false)} /> : <button type="button" onClick={signIn} className="w-full rounded-full bg-[#272727] px-4 py-3 text-left text-[14px] text-[#aaa]">Comment...</button>}
          </div>}
        </section>
    </>
  );

  return (
    <EmojiProvider videoId={videoId}>
    <>
    {off ? <div className="mx-3 mt-5 rounded-2xl bg-[#272727] p-4 text-[14px] text-[#bdbdbd] tab:hidden" data-mobile-comments-off>Comments are turned off.</div> : <button type="button" onClick={() => setMobileOpen(true)} className="mx-3 mt-5 block w-[calc(100%-1.5rem)] rounded-2xl bg-[#272727] p-4 text-left text-white tab:hidden" aria-label={`Open comments, ${view.count} comments`} data-mobile-comments-preview>
      <div className="mb-3 flex items-center gap-2"><span className="text-[18px] font-semibold">Comments</span><span className="text-[14px] text-[#bdbdbd]">{view.count.toLocaleString("en-US")}</span><span className="ml-auto flex items-center gap-1.5" aria-hidden><span className="h-2 w-3 rounded-full bg-white" /><span className="h-2 w-2 rounded-full bg-[#777]" /><span className="h-2 w-2 rounded-full bg-[#777]" /></span></div>
      <div className="flex items-center gap-3">{viewer?.avatarUrl ? <Avatar name={viewer.name} url={viewer.avatarUrl} size={28} /> : <AccountCircleIcon className="h-8 w-8 shrink-0 text-[#aaa]" />}<span className="min-w-0 flex-1 truncate rounded-full bg-[#3f3f3f] px-4 py-2 text-[14px] text-[#bdbdbd]">Comment...</span></div>
    </button>}
    {embedded ? commentsPanel : mobileOpen ? createPortal(commentsPanel, document.body) : commentsPanel}
    </>
    </EmojiProvider>
  );
}

/** The section without a database: a note where the comments would be. */
export function CommentsUnavailable() {
  return (
    <section className="px-3 pb-8 pt-6 tab:px-0" data-comments data-comments-state="no-db" aria-label="Comments">
      <h2 className="mb-4 text-[16px] text-text">Comments</h2>
      <div className="flex items-center gap-4">
        <Avatar name="?" size={40} />
        <div role="status" className="flex-1 rounded-sm border border-divider bg-surface px-4 py-3 text-[14px] leading-5 text-text">
          <p className="font-medium">database not connected</p>
          <p className="mt-1 text-text-2">Comments show here once the publishable key is set.</p>
        </div>
      </div>
    </section>
  );
}
