import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  sortFindings,
  type ApiProject,
  type Finding,
  type FindingDetail,
  type FindingObject,
  type FindingsApi,
  type FindingStatus,
  type Priority,
} from "@/lib/findings-api";
import { readKept, useKept } from "@/lib/kept";
import { usePanelOpen } from "./panel-group";

type Props = {
  api: FindingsApi;
  /** The project's web address, also used for the API project. */
  slug: string;
  name: string;
  /** Highlights a finding's objects in 3D. Resolves to false if none are loaded. */
  onShow: (objects: FindingObject[]) => Promise<boolean>;
  /** Changes when a finding was made elsewhere (from a clash or change), to reload. */
  version: number;
  /** Tells the viewer whether this person may make findings here. */
  onAccess?: (canEdit: boolean) => void;
  /** Gets the list each time it loads, so clashes can show their finding. */
  onFindings?: (findings: Finding[]) => void;
  /** Opens this finding and shows it in 3D once the list has loaded (from a link). */
  initialFinding?: number;
  /** Tells the viewer which finding is open, or null. */
  onActive?: (number: number | null) => void;
};

type State =
  | { kind: "loading" }
  | { kind: "problem"; error: ApiError }
  | { kind: "ready"; project: ApiProject; findings: Finding[] };

const PRIORITY_DOT: Record<Priority, string> = {
  high: "bg-red-500",
  medium: "bg-amber-500",
  low: "bg-slate-400",
};

function asApiError(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError("offline", "Something went wrong. Try again.");
}

/** The team's findings for this project, saved through the API. */
export function FindingsPanel({
  api,
  slug,
  name,
  onShow,
  version,
  onAccess,
  onFindings,
  initialFinding,
  onActive,
}: Props) {
  const [open, setOpen, openAutomatically] = usePanelOpen("findings");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [active, setActiveState] = useState<number | null>(null);
  const setActive = useCallback(
    (number: number | null) => {
      setActiveState(number);
      onActive?.(number);
    },
    [onActive],
  );
  const [reload, setReload] = useState(0);
  const openedInitial = useRef(false);

  const load = useCallback(async () => {
    try {
      const project = await api.project(slug);
      const findings = await api.list(slug);
      setState({ kind: "ready", project, findings });
      onAccess?.(project.role !== "viewer");
      onFindings?.(findings);
      const linked = findings.find((f) => f.number === initialFinding);
      if (linked && !openedInitial.current) {
        openedInitial.current = true;
        openAutomatically();
        setActive(linked.number);
        void onShow(linked.objects);
      }
    } catch (error) {
      setState({ kind: "problem", error: asApiError(error) });
      onAccess?.(false);
    }
  }, [
    api,
    slug,
    onAccess,
    onFindings,
    initialFinding,
    onShow,
    setActive,
    openAutomatically,
  ]);

  useEffect(() => {
    let current = true;
    void (async () => {
      if (current) await load();
    })();
    return () => {
      current = false;
    };
  }, [load, version, reload]);

  async function startProject() {
    setState({ kind: "loading" });
    try {
      await api.createProject(slug, name);
      await load();
    } catch (error) {
      setState({ kind: "problem", error: asApiError(error) });
    }
  }

  function replace(updated: Finding) {
    if (state.kind !== "ready") return;
    setState({
      ...state,
      findings: state.findings.map((f) =>
        f.number === updated.number ? updated : f,
      ),
    });
  }

  const count = state.kind === "ready" ? ` (${state.findings.length})` : "";

  return (
    <section
      aria-label="Findings"
      className="flex max-h-96 flex-col overflow-hidden rounded-md bg-white/95 text-sm shadow-sm dark:bg-slate-900/95"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between gap-2 px-3 py-2 font-medium"
      >
        Findings{count}
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>

      {/* Kept mounted while closed, so unsaved text survives a switch. */}
      <div
        hidden={!open}
        className="overflow-y-auto border-t border-brand-100 dark:border-brand-900"
      >
        {state.kind === "loading" && (
          <p className="px-3 py-2 opacity-70">Loading…</p>
        )}
        {state.kind === "problem" && (
          <Problem
            error={state.error}
            onStart={startProject}
            onRetry={() => setReload((n) => n + 1)}
          />
        )}
        {state.kind === "ready" && state.findings.length === 0 && (
          <p className="px-3 py-2 opacity-70">
            No findings yet.{" "}
            {state.project.role !== "viewer" &&
              "Choose a clash or a change and press “Make a finding”."}
          </p>
        )}
        {state.kind === "ready" && (
          <ol>
            {sortFindings(state.findings).map((finding) => (
              <FindingRow
                key={finding.number}
                finding={finding}
                api={api}
                slug={slug}
                canEdit={state.project.role !== "viewer"}
                active={active === finding.number}
                onOpen={() => {
                  setActive(active === finding.number ? null : finding.number);
                  if (active !== finding.number) void onShow(finding.objects);
                }}
                onChange={replace}
                onDeleted={() => {
                  setActive(null);
                  setReload((n) => n + 1);
                }}
              />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Problem({
  error,
  onStart,
  onRetry,
}: {
  error: ApiError;
  onStart: () => void;
  onRetry: () => void;
}) {
  const box = "flex flex-col items-start gap-2 px-3 py-2";
  const button =
    "rounded-md border border-brand-300 px-2.5 py-1 hover:bg-brand-50 dark:border-brand-500/50 dark:hover:bg-brand-900";
  switch (error.problem) {
    case "signed-out":
      return (
        <div className={box}>
          <p>
            Sign in to save findings for this model and share them with your
            team.
          </p>
          <Link href="/sign-in" className={button}>
            Sign in
          </Link>
        </div>
      );
    case "not-found":
      return (
        <div className={box}>
          <p>You are not in a team project for this model yet.</p>
          <button type="button" onClick={onStart} className={button}>
            Start a team project
          </button>
        </div>
      );
    case "taken":
      return (
        <p className={box}>
          Another team already works on this model. Ask its owner to add you.
        </p>
      );
    default:
      return (
        <div className={box}>
          <p role="alert">
            {error.problem === "not-set-up"
              ? "Findings are not set up on this server yet."
              : error.message}
          </p>
          <button type="button" onClick={onRetry} className={button}>
            Try again
          </button>
        </div>
      );
  }
}

function FindingRow({
  finding,
  api,
  slug,
  canEdit,
  active,
  onOpen,
  onChange,
  onDeleted,
}: {
  finding: Finding;
  api: FindingsApi;
  slug: string;
  canEdit: boolean;
  active: boolean;
  onOpen: () => void;
  onChange: (finding: Finding) => void;
  onDeleted: (number: number) => void;
}) {
  const done = finding.status === "resolved" || finding.status === "closed";
  return (
    <li className="border-b border-brand-100 last:border-b-0 dark:border-brand-900">
      <button
        type="button"
        aria-expanded={active}
        onClick={onOpen}
        className="flex w-full items-baseline gap-2 px-3 py-1.5 text-left hover:bg-brand-50 aria-expanded:bg-brand-100 dark:hover:bg-brand-900/40 dark:aria-expanded:bg-brand-900/70"
      >
        <span
          aria-hidden
          className={`mt-1 size-2 shrink-0 self-start rounded-full ${PRIORITY_DOT[finding.priority]}`}
        />
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate ${done ? "line-through opacity-75" : ""}`}
          >
            #{finding.number} {finding.title}
          </span>
          <span className="block truncate text-xs opacity-70">
            {STATUS_LABELS[finding.status]} ·{" "}
            {PRIORITY_LABELS[finding.priority]} priority
            {finding.assignee && ` · ${finding.assignee.split("@")[0]}`}
            {finding.due_date && ` · due ${finding.due_date}`}
            {finding.comment_count > 0 && ` · ${finding.comment_count} 💬`}
          </span>
        </span>
      </button>
      {active && (
        <FindingDetails
          number={finding.number}
          api={api}
          slug={slug}
          canEdit={canEdit}
          onChange={onChange}
          onDeleted={onDeleted}
        />
      )}
    </li>
  );
}

const isText = (v: unknown): v is string => typeof v === "string";

function FindingDetails({
  number,
  api,
  slug,
  canEdit,
  onChange,
  onDeleted,
}: {
  number: number;
  api: FindingsApi;
  slug: string;
  canEdit: boolean;
  onChange: (finding: Finding) => void;
  onDeleted: (number: number) => void;
}) {
  const [detail, setDetail] = useState<FindingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A comment not sent yet stays after a reload.
  const [comment, setComment] = useKept(
    `comment:${slug}:${number}`,
    "",
    isText,
  );
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!canEdit) return;
    let current = true;
    api
      .members(slug)
      .then((list) => current && setMembers(list.map((m) => m.email)))
      .catch(() => current && setMembers([]));
    return () => {
      current = false;
    };
  }, [api, slug, canEdit]);

  useEffect(() => {
    let current = true;
    api
      .get(slug, number)
      .then((d) => current && setDetail(d))
      .catch((e: unknown) => current && setError(asApiError(e).message));
    return () => {
      current = false;
    };
  }, [api, slug, number]);

  async function save(run: () => Promise<FindingDetail>) {
    setBusy(true);
    setError(null);
    try {
      const updated = await run();
      setDetail(updated);
      onChange({ ...updated, comment_count: updated.comments.length });
      return true;
    } catch (e) {
      setError(asApiError(e).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!detail) {
    return (
      <p className="px-3 pb-2 text-xs opacity-70">{error ?? "Loading…"}</p>
    );
  }

  const select =
    "rounded border border-brand-300 bg-transparent px-1 py-0.5 dark:border-brand-500/50";

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.deleteFinding(slug, number);
      onDeleted(number);
    } catch (e) {
      setError(asApiError(e).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 px-3 pb-3 text-xs">
      {editing ? (
        <EditForm
          detail={detail}
          busy={busy}
          onCancel={() => setEditing(false)}
          onSave={(title, description) =>
            void save(() =>
              api.update(slug, number, { title, description }),
            ).then((ok) => ok && setEditing(false))
          }
        />
      ) : (
        detail.description && (
          <p className="whitespace-pre-line">{detail.description}</p>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-1">
          Status
          <select
            className={select}
            value={detail.status}
            disabled={!canEdit || busy}
            onChange={(e) =>
              void save(() =>
                api.update(slug, number, {
                  status: e.target.value as FindingStatus,
                }),
              )
            }
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Priority
          <select
            className={select}
            value={detail.priority}
            disabled={!canEdit || busy}
            onChange={(e) =>
              void save(() =>
                api.update(slug, number, {
                  priority: e.target.value as Priority,
                }),
              )
            }
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Responsible
          <select
            className={`${select} max-w-40`}
            value={detail.assignee ?? ""}
            disabled={!canEdit || busy}
            onChange={(e) =>
              void save(() =>
                api.update(slug, number, { assignee: e.target.value || null }),
              )
            }
          >
            <option value="">Nobody</option>
            {[
              ...new Set([
                ...members,
                ...(detail.assignee ? [detail.assignee] : []),
              ]),
            ].map((email) => (
              <option key={email} value={email}>
                {email}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Due
          <input
            type="date"
            className={select}
            value={detail.due_date ?? ""}
            disabled={!canEdit || busy}
            onChange={(e) =>
              void save(() =>
                api.update(slug, number, { due_date: e.target.value || null }),
              )
            }
          />
        </label>
      </div>
      <p className="opacity-70">
        Made by {detail.created_by} on{" "}
        {new Date(detail.created_at).toLocaleDateString()}
      </p>
      {detail.comments.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {detail.comments.map((c, i) => (
            <li
              key={i}
              className="rounded bg-brand-50 px-2 py-1 dark:bg-brand-900/40"
            >
              <span className="font-medium">{c.author}</span>
              <p className="whitespace-pre-line">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            const body = comment.trim();
            if (!body) return;
            const sent = comment;
            void save(() => api.comment(slug, number, body)).then(
              // Newer text typed while saving stays.
              (ok) =>
                ok &&
                readKept(`comment:${slug}:${number}`, "") === sent &&
                setComment(""),
            );
          }}
        >
          <input
            aria-label="Comment"
            placeholder="Add a comment"
            value={comment}
            maxLength={5000}
            onChange={(e) => setComment(e.target.value)}
            className="min-w-0 flex-1 rounded border border-brand-300 bg-transparent px-2 py-1 dark:border-brand-500/50"
          />
          <button
            type="submit"
            disabled={busy || !comment.trim()}
            className="rounded bg-brand-900 px-2 py-1 font-medium text-white disabled:opacity-50"
          >
            Send
          </button>
        </form>
      )}
      {canEdit && !editing && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="underline underline-offset-2"
          >
            Edit title and description
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="text-red-700 underline underline-offset-2 dark:text-red-400"
            >
              Delete…
            </button>
          ) : (
            <span className="flex items-center gap-2">
              Delete finding #{number} and its comments?
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove()}
                className="rounded bg-red-700 px-2 py-0.5 font-medium text-white disabled:opacity-50"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="underline underline-offset-2"
              >
                Keep
              </button>
            </span>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function EditForm({
  detail,
  busy,
  onSave,
  onCancel,
}: {
  detail: FindingDetail;
  busy: boolean;
  onSave: (title: string, description: string) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(detail.title);
  const [description, setDescription] = useState(detail.description);
  const field =
    "rounded border border-brand-300 bg-transparent px-2 py-1 dark:border-brand-500/50";
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) onSave(title.trim(), description);
      }}
    >
      <input
        aria-label="Title"
        value={title}
        maxLength={200}
        required
        onChange={(e) => setTitle(e.target.value)}
        className={field}
      />
      <textarea
        aria-label="Description"
        value={description}
        maxLength={5000}
        rows={3}
        onChange={(e) => setDescription(e.target.value)}
        className={field}
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="rounded bg-brand-900 px-2 py-1 font-medium text-white disabled:opacity-50"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="underline underline-offset-2"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
