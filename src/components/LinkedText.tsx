import Link from "next/link";
import { richParts } from "@/lib/text/linkify";

/** Plain text with web addresses as links, #hashtags as links to their page, and uploaded GIFs as pictures. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {richParts(text).map((p, i) =>
        p.kind === "text" ? (
          <span key={i}>{p.text}</span>
        ) : p.kind === "tag" ? (
          <Link key={i} href={`/hashtag/${encodeURIComponent(p.tag)}`} className="text-[var(--link)] hover:underline" data-hashtag={p.tag}>
            {p.text}
          </Link>
        ) : p.kind === "mention" ? (
          p.name === "everyone" ? (
            <strong key={i} className="rounded-[4px] bg-[var(--active)] px-1 font-medium" data-mention="everyone">
              {p.text}
            </strong>
          ) : (
            <Link key={i} href={`/@${p.name}`} className="rounded-[4px] bg-[var(--active)] px-1 font-medium text-[var(--link)] hover:underline" data-mention={p.name}>
              {p.text}
            </Link>
          )
        ) : p.kind === "gif" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={p.src} alt="GIF" loading="lazy" className="my-1 block h-auto max-h-64 w-full max-w-[320px] rounded-[10px] bg-black/10 object-contain" data-gif />
        ) : (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-[var(--link)] hover:underline" data-desc-link>
            {p.text}
          </a>
        ),
      )}
    </>
  );
}
