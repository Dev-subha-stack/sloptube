import Link from "next/link";
import { richParts } from "@/lib/text/linkify";

/** Plain text with web addresses as links, #hashtags as links to their page, and uploaded GIFs as pictures. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {richParts(text).map((p, i) =>
        p.kind === "text" ? (
          <span key={i} className="whitespace-pre-wrap [overflow-wrap:anywhere]">{p.text}</span>
        ) : p.kind === "tag" ? (
          <Link key={i} href={`/hashtag/${encodeURIComponent(p.tag)}`} className="break-words text-[var(--link)] hover:underline [overflow-wrap:anywhere]" data-hashtag={p.tag}>
            {p.text}
          </Link>
        ) : p.kind === "mention" ? (
          p.name === "everyone" ? (
            <strong key={i} className="rounded-[4px] bg-[var(--active)] px-1 font-medium [overflow-wrap:anywhere]" data-mention="everyone">
              {p.text}
            </strong>
          ) : (
            <Link key={i} href={`/@${p.name}`} className="rounded-[4px] bg-[var(--active)] px-1 font-medium text-[var(--link)] hover:underline [overflow-wrap:anywhere]" data-mention={p.name}>
              {p.text}
            </Link>
          )
        ) : p.kind === "gif" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={p.src} alt="GIF" loading="lazy" className="my-1 inline-block h-auto w-auto max-h-64 max-w-full rounded-[10px] object-contain align-bottom" style={{ maxWidth: "min(320px, 100%)" }} data-gif />
        ) : (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-[var(--link)] hover:underline" data-desc-link>
            {p.text}
          </a>
        ),
      )}
    </>
  );
}
