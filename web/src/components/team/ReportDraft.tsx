"use client";

import { useEffect, useState } from "react";
import {
  answerParts,
  ApiError,
  type AiAnswer,
  type FindingsApi,
} from "@/lib/findings-api";
import { useKept } from "@/lib/kept";
import { findingLink } from "@/lib/findings-report";

const LANGUAGES = ["English", "Norwegian", "Swedish", "Danish", "German"];

/**
 * An AI-written summary of the findings in the report, for the team to check and
 * edit. Each fact links to its finding; unsupported sentences are listed. Hidden
 * when the AI assistant is not set up.
 */
const isText = (v: unknown): v is string => typeof v === "string";

export function ReportDraft({
  api,
  slug,
  findings,
}: {
  api: FindingsApi;
  slug: string;
  /** Numbers of the findings shown in the report. */
  findings: number[];
}) {
  const [enabled, setEnabled] = useState(false);
  const [language, setLanguage] = useKept("report:language", "English", isText);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<AiAnswer | null>(null);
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

  async function write() {
    setBusy(true);
    setError(null);
    try {
      setDraft(await api.reportDraft(slug, findings.slice(0, 20), language));
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "The AI did not answer. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="report-draft"
      className="flex flex-col gap-2 rounded-lg border border-brand-100 p-4 dark:border-brand-900"
    >
      <h2 id="report-draft" className="font-semibold">
        Summary (AI draft)
      </h2>
      <div className="flex flex-wrap items-center gap-2 text-sm print:hidden">
        <label className="flex items-center gap-1">
          Language
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded border border-brand-300 bg-transparent px-1 py-0.5 dark:border-brand-500/50"
          >
            {LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void write()}
          disabled={busy || findings.length === 0}
          className="rounded-md border border-brand-300 px-3 py-1.5 hover:bg-brand-50 disabled:opacity-50 dark:border-brand-500/50 dark:hover:bg-brand-900"
        >
          {busy
            ? "Writing…"
            : draft
              ? "Write again"
              : "Write a summary with AI"}
        </button>
        {findings.length > 20 && (
          <span className="opacity-70">Covers the first 20.</span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {draft && (
        <>
          <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            {draft.review_notice}
          </p>
          <p className="text-sm whitespace-pre-line">
            {answerParts(draft.answer, draft.evidence).map((part, i) =>
              "text" in part ? (
                <span key={i}>{part.text}</span>
              ) : part.evidence.kind === "finding" ? (
                <a
                  key={i}
                  href={findingLink("", slug, part.evidence.finding!)}
                  title={part.evidence.label}
                  className="underline"
                >
                  [#{part.evidence.finding}]
                </a>
              ) : (
                <span
                  key={i}
                  title={part.evidence.label}
                  className="text-xs opacity-70"
                >
                  [{part.evidence.label}]
                </span>
              ),
            )}
          </p>
          {draft.unsupported.length > 0 && (
            <div className="text-xs">
              <p className="font-medium">
                Not backed by the model data — check before using:
              </p>
              <ul className="ml-4 list-disc opacity-80">
                {draft.unsupported.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
