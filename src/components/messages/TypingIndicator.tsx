import type { ReactNode } from "react";

export function TypingIndicator({ label }: { label?: ReactNode }) {
  const accessibleLabel = typeof label === "string" ? `${label}, typing` : "Typing";
  return (
    <span className="slop-typing-indicator" role="status" aria-label={accessibleLabel}>
      {label && <span aria-hidden="true">{label}</span>}
      <span className="slop-typing-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
