import { useEffect, useState } from "react";
import {
  answerParts,
  ApiError,
  type AiAnswer,
  type AiEvidence,
  type FindingsApi,
} from "@/lib/findings-api";
import { useKept } from "@/lib/kept";
import { usePanelOpen } from "./panel-group";

type Props = {
  api: FindingsApi;
  slug: string;
  /** The finding open in the findings panel, if any. */
  finding: number | null;
  /** Shows a piece of evidence in 3D: a finding's objects, or one object. */
  onEvidence: (evidence: AiEvidence) => void;
};

/**
 * Ask the AI assistant about the model. It answers from the project's data only,
 * every fact links to its source, and the answer is marked as a draft that a
 * qualified engineer must check. Hidden when the assistant is not set up.
 */
const isText = (v: unknown): v is string => typeof v === "string";

export function AiPanel({ api, slug, finding, onEvidence }: Props) {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = usePanelOpen("assistant");
  // A question not asked yet stays after a reload.
  const [question, setQuestion] = useKept(`ai:${slug}:question`, "", isText);
  const [aboutFinding, setAboutFinding] = useState(true);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<AiAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    api
      .aiStatus(slug)
      .then((s) => current && setEnabled(s.enabled))
      .catch(() => current && setEnabled(false));
    return () => {
      current = false;
    };
  }, [api, slug]);

  if (!enabled) return null;

  async function send(text: string) {
    setBusy(true);
    setError(null);
    try {
      const useFinding = finding !== null && aboutFinding ? finding : undefined;
      setAnswer(await api.ask(slug, text, useFinding));
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "The assistant did not answer. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="AI assistant"
      className="flex max-h-[28rem] flex-col overflow-hidden rounded-md bg-white/95 text-sm shadow-sm dark:bg-slate-900/95"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between gap-2 px-3 py-2 font-medium"
      >
        Ask the AI
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {/* Kept mounted while closed, so unsaved text survives a switch. */}
      <div
        hidden={!open}
        className="flex flex-col gap-2 overflow-y-auto border-t border-brand-100 px-3 py-2 dark:border-brand-900"
      >
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim()) void send(question.trim());
          }}
        >
          <textarea
            aria-label="Question for the AI"
            placeholder="Why is this a problem, and what should we check?"
            rows={2}
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="resize-y rounded border border-brand-300 bg-transparent px-2 py-1 dark:border-brand-500/50"
          />
          {finding !== null && (
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={aboutFinding}
                onChange={(e) => setAboutFinding(e.target.checked)}
              />
              About finding #{finding}
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || !question.trim()}
              className="rounded bg-brand-900 px-2.5 py-1 font-medium text-white disabled:opacity-50"
            >
              {busy ? "Thinking…" : "Ask"}
            </button>
            {finding !== null && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void send(
                    "Explain this finding and what the team should check.",
                  )
                }
                className="rounded border border-brand-300 px-2.5 py-1 disabled:opacity-50 dark:border-brand-500/50"
              >
                Explain finding #{finding}
              </button>
            )}
          </div>
        </form>
        {error && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        {answer && <AnswerView answer={answer} onEvidence={onEvidence} />}
      </div>
    </section>
  );
}

function AnswerView({
  answer,
  onEvidence,
}: {
  answer: AiAnswer;
  onEvidence: (evidence: AiEvidence) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        {answer.review_notice}
      </p>
      <p className="whitespace-pre-line">
        {answerParts(answer.answer, answer.evidence).map((part, i) =>
          "text" in part ? (
            <span key={i}>{part.text}</span>
          ) : (
            <button
              key={i}
              type="button"
              title={part.evidence.label}
              onClick={() => onEvidence(part.evidence)}
              className="mx-0.5 rounded bg-brand-100 px-1 text-xs font-medium text-brand-900 hover:bg-brand-300 dark:bg-brand-900 dark:text-brand-100"
            >
              {part.evidence.kind === "finding"
                ? `#${part.evidence.finding}`
                : "object"}
            </button>
          ),
        )}
      </p>
      {answer.unsupported.length > 0 && (
        <div className="text-xs">
          <p className="font-medium">
            Not backed by the model data — check before using:
          </p>
          <ul className="ml-4 list-disc opacity-80">
            {answer.unsupported.map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
