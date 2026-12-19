import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  backHref: string;
  backLabel: string;
  /** Names of the models shown, if known. */
  models?: string[];
  children: ReactNode;
};

/**
 * A full-height page for the 3D view: one slim title row, and the rest of the
 * screen below the top bar for the model.
 */
export function ModelFrame({ backHref, backLabel, models, children }: Props) {
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-[26rem] flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-brand-100 bg-white px-4 text-sm dark:border-blueprint-line dark:bg-blueprint">
        <Link
          href={backHref}
          className="truncate underline-offset-4 hover:underline"
        >
          ← {backLabel}
        </Link>
        <span aria-hidden="true" className="text-brand-300">
          /
        </span>
        <h1 className="shrink-0 font-semibold">3D model</h1>
        {models && models.length > 0 && (
          <p className="ml-auto truncate text-brand-500 max-sm:hidden dark:text-brand-300">
            {models.join(", ")}
          </p>
        )}
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
