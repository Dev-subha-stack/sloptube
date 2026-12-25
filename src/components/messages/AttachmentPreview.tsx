"use client";

import { useEffect, useState } from "react";

/** A small local preview for a file that has not been sent yet. */
export function AttachmentPreview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  const video = file.type.startsWith("video/");
  return (
    <div className="shrink-0 border-t border-divider bg-[var(--hover)] px-3 py-3 sm:px-4" data-chat-upload-preview>
      <div className="relative w-fit max-w-[min(240px,70vw)] overflow-hidden rounded-xl border border-divider bg-surface p-2 shadow-sm">
        <div className="relative h-[136px] w-[min(220px,64vw)] overflow-hidden rounded-lg bg-black/15">
        {url && (video ? (
          <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Preview of ${file.name}`} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Preview of ${file.name}`} className="h-full w-full object-cover" />
        ))}
          {video && <span className="pointer-events-none absolute inset-0 grid place-items-center text-3xl text-white drop-shadow" aria-hidden>▶</span>}
          <button type="button" onClick={onRemove} aria-label="Remove attachment" title="Remove attachment" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/70 text-[20px] text-white shadow hover:bg-black">
            ×
          </button>
        </div>
        <div className="mt-2 min-w-0 px-1">
          <p className="max-w-[208px] truncate text-[13px] font-medium text-text">{file.name}</p>
          <p className="text-[12px] text-text-2">{video ? "Video ready to send" : "Image ready to send"}</p>
        </div>
      </div>
    </div>
  );
}

