"use client";

import { STAFF_OPENINGS } from "@/lib/staff/hiring";
import { STAFF_DUTIES } from "@/lib/staff/handbook";
import { card } from "./AdminShell";

/** A reference for staff training and hiring. */
export function StaffHandbook() {
  return (
    <section className={`${card} p-5`} aria-label="Staff handbook">
      <h2 className="text-[16px] font-semibold text-text">Staff handbook</h2>
      <p className="mt-1 text-[13px] text-text-2">Suggested responsibilities for hiring and training. Open a role to review its duties.</p>
      <div className="mt-3 divide-y divide-divider">
        {STAFF_OPENINGS.map((role) => (
          <details key={role.title} className="py-3">
            <summary className="cursor-pointer text-[14px] font-medium text-text">{role.title}</summary>
            <p className="mt-2 text-[13px] text-text-2">{role.description}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-text-2">
              {STAFF_DUTIES[role.title].map((duty) => <li key={duty}>{duty}</li>)}
            </ul>
          </details>
        ))}
      </div>
      <h3 className="mt-3 text-[14px] font-medium text-text">Case review checklist</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-text-2">
        <li>Read the report and relevant context.</li>
        <li>Check the community rules and previous decisions.</li>
        <li>Record the reason for the decision and escalate unclear cases.</li>
        <li>Review any appeal with fresh context.</li>
      </ol>
    </section>
  );
}
