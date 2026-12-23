"use client";

import Link from "next/link";
import { useState } from "react";
import { STATUS_LABELS, type Finding } from "@/lib/findings-api";

const COLOURS: Record<Finding["status"], string> = {
  open: "bg-red-700",
  in_progress: "bg-amber-600",
  resolved: "bg-emerald-700",
  closed: "bg-slate-500",
};

/**
 * Numbered pins for the findings on one page of a drawing, laid over it. The
 * parent must be positioned and exactly as large as the drawing.
 */
export function DrawingPins({
  slug,
  findings,
  initiallyOpen = null,
}: {
  slug: string;
  findings: Finding[];
  /** A finding whose card to show, such as one just made. */
  initiallyOpen?: number | null;
}) {
  const [open, setOpen] = useState<number | null>(initiallyOpen);
  // Show the card of a finding that was just made.
  const [shown, setShown] = useState(initiallyOpen);
  if (initiallyOpen !== shown) {
    setShown(initiallyOpen);
    setOpen(initiallyOpen);
  }
  const chosen = findings.find((f) => f.number === open);

  return (
    <>
      {findings.map((finding) =>
        finding.pin ? (
          <button
            key={finding.number}
            type="button"
            aria-label={`Finding ${finding.number}: ${finding.title}, ${STATUS_LABELS[finding.status]}`}
            aria-expanded={open === finding.number}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onClick={() =>
              setOpen(open === finding.number ? null : finding.number)
            }
            style={{
              left: `${finding.pin.x * 100}%`,
              top: `${finding.pin.y * 100}%`,
            }}
            className={`absolute grid h-7 min-w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white px-1 text-xs font-semibold text-white shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${COLOURS[finding.status]}`}
          >
            {finding.number}
          </button>
        ) : null,
      )}
      {chosen?.pin && (
        <div
          role="dialog"
          aria-label={`Finding ${chosen.number}`}
          onPointerDown={(event) => event.stopPropagation()}
          style={{
            left: `${chosen.pin.x * 100}%`,
            top: `${chosen.pin.y * 100}%`,
          }}
          // Opens towards the middle, so it never sticks out past the edge.
          className={`absolute z-10 mt-5 w-64 ${chosen.pin.x < 0.5 ? "" : "-translate-x-full"} rounded-md bg-white p-3 text-sm shadow-lg dark:bg-slate-900`}
        >
          <p className="font-semibold">
            #{chosen.number} {chosen.title}
          </p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            {STATUS_LABELS[chosen.status]}
            {chosen.assignee && `, ${chosen.assignee}`}
          </p>
          {chosen.description && (
            <p className="mt-2 line-clamp-3">{chosen.description}</p>
          )}
          <div className="mt-2 flex justify-between">
            <Link
              href={`/projects/${slug}/report`}
              className="underline underline-offset-4"
            >
              Findings report
            </Link>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="underline underline-offset-4"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
