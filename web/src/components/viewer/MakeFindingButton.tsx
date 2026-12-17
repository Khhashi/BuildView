import { useState } from "react";
import { ApiError } from "@/lib/findings-api";

type Props = {
  /** Saves the finding and resolves to its number. */
  onMake: () => Promise<number>;
  /** A finding that is already about this clash or change. */
  existing?: number;
};

/** Saves the chosen clash or change as a finding for the team. */
export function MakeFindingButton({ onMake, existing }: Props) {
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "busy" }
    | { kind: "made"; number: number }
    | { kind: "error"; message: string }
  >({ kind: "idle" });

  async function make() {
    setState({ kind: "busy" });
    try {
      setState({ kind: "made", number: await onMake() });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Could not save the finding. Try again.";
      setState({ kind: "error", message });
    }
  }

  return (
    <div className="flex items-center gap-2 border-t border-brand-100 px-3 py-2 dark:border-brand-900">
      {state.kind === "made" ? (
        <p>Saved as finding #{state.number}.</p>
      ) : existing !== undefined && state.kind === "idle" ? (
        <p>Already saved as finding #{existing}.</p>
      ) : (
        <button
          type="button"
          onClick={() => void make()}
          disabled={state.kind === "busy"}
          className="rounded-md bg-brand-900 px-2.5 py-1 font-medium text-white hover:bg-brand-900/90 disabled:opacity-60"
        >
          {state.kind === "busy" ? "Saving…" : "Make a finding"}
        </button>
      )}
      {state.kind === "error" && (
        <p role="alert" className="text-xs text-red-700 dark:text-red-400">
          {state.message}
        </p>
      )}
    </div>
  );
}
