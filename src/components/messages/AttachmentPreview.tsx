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
    <div className="flex shrink-0 items-center gap-3 border-t border-divider bg-[var(--hover)] px-3 py-2 sm:px-4" data-chat-upload-preview>
      <div className="relative h-[58px] w-[74px] shrink-0 overflow-hidden rounded-lg bg-black/15">
        {url && (video ? (
          <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Preview of ${file.name}`} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Preview of ${file.name}`} className="h-full w-full object-cover" />
        ))}
        {video && <span className="pointer-events-none absolute inset-0 grid place-items-center text-xl text-white drop-shadow" aria-hidden>▶</span>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-text">{file.name}</p>
        <p className="text-[12px] text-text-2">{video ? "Video preview" : "Image preview"}</p>
      </div>
      <button type="button" onClick={onRemove} aria-label="Remove attachment" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[20px] text-icon hover:bg-surface">
        ×
      </button>
    </div>
  );
}

