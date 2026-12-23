"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiToken } from "@/lib/auth-client";
import { apiUrl } from "@/lib/env";
import {
  findingAbout,
  findingsApi,
  type Finding,
  type FindingObject,
} from "@/lib/findings-api";
import { AiPanel } from "./AiPanel";
import { FindingsPanel } from "./FindingsPanel";
import { createViewer, type ModelSource, type Viewer } from "./engine";
import { LoadStatus } from "./LoadStatus";
import { describeLoadError, type Status } from "./progress";
import { ObjectDetailsPanel } from "./ObjectDetailsPanel";
import type { Selection } from "./selection";
import { parseClashReport, type Clash, type ClashReport } from "./clash-report";
import { ClashPanel } from "./ClashPanel";
import { parseChangeReport, type ChangeReport } from "./change-report";
import { ChangesPanel } from "./ChangesPanel";
import { ViewerFilters } from "./ViewerFilters";
import { ViewerToolbar } from "./ViewerToolbar";
import { PanelGroup } from "./panel-group";

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Shows one or more IFC models from the same project in 3D. */
export default function IfcViewer({
  models,
  clashesUrl,
  changesUrl,
  project,
  name,
  loadClashes,
  loadChanges,
  keepAs,
}: {
  models: ModelSource[];
  clashesUrl?: string;
  changesUrl?: string;
  /** Gets clash results another way than a public file, e.g. from the API. */
  /** With `exact`, the real shapes are checked too (slower). */
  loadClashes?: (exact: boolean) => Promise<unknown>;
  /** Gets a model comparison another way than a public file. Null means none. */
  loadChanges?: () => Promise<unknown | null>;
  /** Shows the team's findings for this project when sign-in is set up. */
  project?: { slug: string; name: string };
  /** Used to name saved images, also when sign-in is not set up. */
  name?: string;
  /**
   * Keeps view choices after a reload under this name (the project), also
   * without sign-in. Leave it out for files opened from the computer.
   */
  keepAs?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({
    state: "loading",
    progress: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [clashes, setClashes] = useState<ClashReport | null>(null);
  const [exact, setExact] = useState(false);
  const [checking, setChecking] = useState(false);
  const [changes, setChanges] = useState<ChangeReport | null>(null);
  const [canMakeFindings, setCanMakeFindings] = useState(false);
  const [findingsVersion, setFindingsVersion] = useState(0);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [openFinding, setOpenFinding] = useState<number | null>(null);
  // A link like …/model?finding=3 opens that finding.
  const [initialFinding] = useState(
    () =>
      Number(new URLSearchParams(window.location.search).get("finding")) ||
      undefined,
  );
  const api = useMemo(
    () =>
      project ? findingsApi({ baseUrl: apiUrl(), getToken: apiToken }) : null,
    [project],
  );

  useEffect(() => {
    if (!viewer || (!changesUrl && !loadChanges)) return;
    let current = true;
    const load = loadChanges ?? (() => fetchJson(changesUrl!));
    load()
      .then((data) => current && data && setChanges(parseChangeReport(data)))
      .catch((error: unknown) => console.warn("No model comparison:", error));
    return () => {
      current = false;
    };
  }, [viewer, changesUrl, loadChanges]);

  // Clash results are a small JSON file. A missing file just means no list.
  useEffect(() => {
    if (!viewer || (!clashesUrl && !loadClashes)) return;
    let current = true;
    const load = loadClashes
      ? () => loadClashes(exact)
      : () => fetchJson(clashesUrl!);
    load()
      .then((data) => current && setClashes(parseClashReport(data)))
      .catch((error: unknown) => console.warn("No clash results:", error))
      .finally(() => current && setChecking(false));
    return () => {
      current = false;
    };
  }, [viewer, clashesUrl, loadClashes, exact]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    (async () => {
      const viewer = await createViewer(container, { onSelect: setSelection });
      dispose = viewer.dispose;
      if (cancelled) return viewer.dispose();

      for (const [i, model] of models.entries()) {
        const load = viewer.loadIfc(model, (stage, fraction) => {
          if (cancelled) return;
          const progress = {
            model: model.name,
            index: i + 1,
            count: models.length,
            stage,
            fraction,
          };
          setStatus({ state: "loading", progress });
        });
        if (model.previousOf) {
          // Only needed to show removed objects; the view works without it.
          await load.catch((error: unknown) => console.warn(error));
        } else {
          await load;
        }
        if (cancelled) return;
      }
      await viewer.setView("3d");
      if (cancelled) return;
      setStatus({ state: "ready" });
      setViewer(viewer);
    })().catch((error: unknown) => {
      console.error(error);
      if (!cancelled)
        setStatus({ state: "error", message: describeLoadError(error) });
    });

    return () => {
      cancelled = true;
      setViewer(null);
      setSelection(null);
      dispose?.();
    };
  }, [models, attempt]);

  // Escape clears the selection.
  useEffect(() => {
    if (!viewer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSelection(null);
      void viewer.select(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewer]);

  function clearSelection() {
    setSelection(null);
    void viewer?.select(null);
  }

  async function showClash(clash: Clash) {
    setSelection(null);
    return viewer ? viewer.showClash(clash.a, clash.b) : false;
  }

  async function showRemoved(guid: string) {
    setSelection(null);
    if (!viewer || !changes) return false;
    return viewer.showRemoved({ system: changes.system, guid });
  }

  async function showChange(guid: string, kind: "added" | "changed") {
    setSelection(null);
    if (!viewer || !changes) return false;
    return viewer.showChange({ system: changes.system, guid }, kind);
  }

  // Stable, because the findings panel loads again when its callbacks change.
  const showFinding = useCallback(
    async (objects: FindingObject[]) => {
      setSelection(null);
      return viewer ? viewer.showObjects(objects) : false;
    },
    [viewer],
  );

  const makeFinding = useCallback(
    async (save: () => Promise<{ number: number }>) => {
      const finding = await save();
      setFindingsVersion((n) => n + 1);
      return finding.number;
    },
    [],
  );

  const makeClashFinding =
    api && project && canMakeFindings
      ? (clash: Clash) => makeFinding(() => api.fromClash(project.slug, clash))
      : undefined;

  const makeChangeFinding =
    api && project && canMakeFindings && changes
      ? (kind: "added" | "changed", item: object) =>
          makeFinding(() =>
            api.fromChange(project.slug, {
              system: changes.system,
              kind,
              item,
            }),
          )
      : undefined;

  function retry() {
    setStatus({ state: "loading", progress: null });
    setAttempt((n) => n + 1);
  }

  return (
    <div className="relative h-full min-h-[24rem] w-full flex-1 overflow-hidden bg-brand-50 dark:bg-brand-900/20">
      <div
        ref={containerRef}
        className="absolute inset-0"
        aria-label="3D model"
        role="img"
      />
      <LoadStatus status={status} onRetry={retry} />
      {viewer && (
        <ViewerToolbar viewer={viewer} projectName={name ?? project?.name} />
      )}
      {viewer && (
        <PanelGroup
          keepAs={keepAs ?? project?.slug}
          defaultOpen={changes ? "changes" : clashes ? "clashes" : "findings"}
        >
          {/* On phones the panels sit in a sheet at the bottom, so the model stays
              visible; each opens upward from its heading. */}
          <div className="absolute top-2 left-2 z-10 flex w-72 max-w-[calc(100%-1rem)] flex-col gap-2 max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-h-[65%] max-sm:w-auto max-sm:max-w-none max-sm:flex-col-reverse max-sm:overflow-y-auto max-sm:rounded-t-xl max-sm:bg-brand-50/95 max-sm:p-2 max-sm:shadow-lg dark:max-sm:bg-slate-950/95">
            <ViewerFilters viewer={viewer} keepAs={keepAs ?? project?.slug} />
            {api && project && (
              <FindingsPanel
                api={api}
                slug={project.slug}
                name={project.name}
                onShow={showFinding}
                version={findingsVersion}
                onAccess={setCanMakeFindings}
                onFindings={setFindings}
                initialFinding={initialFinding}
                onActive={setOpenFinding}
              />
            )}
            {api && project && (
              <AiPanel
                api={api}
                slug={project.slug}
                finding={openFinding}
                onEvidence={(evidence) => {
                  if (evidence.kind === "finding") {
                    const match = findings.find(
                      (f) => f.number === evidence.finding,
                    );
                    if (match) void showFinding(match.objects);
                  } else if (evidence.system && evidence.guid) {
                    void showFinding([
                      {
                        system: evidence.system,
                        guid: evidence.guid,
                        ifc_class: "",
                      },
                    ]);
                  }
                }}
              />
            )}
            {clashes && (
              <ClashPanel
                report={clashes}
                onShow={showClash}
                onMakeFinding={makeClashFinding}
                exact={loadClashes ? { on: exact, checking } : undefined}
                onExactChange={(on) => {
                  setChecking(true);
                  setExact(on);
                }}
                findingFor={(clash) =>
                  findingAbout(findings, [clash.a, clash.b])
                }
              />
            )}
            {changes && (
              <ChangesPanel
                report={changes}
                onShow={showChange}
                onShowRemoved={
                  models.some((m) => m.previousOf === changes.system)
                    ? showRemoved
                    : undefined
                }
                onMakeFinding={makeChangeFinding}
                findingFor={(guid) =>
                  findingAbout(findings, [{ system: changes.system, guid }])
                }
              />
            )}
          </div>
        </PanelGroup>
      )}
      {viewer && selection && (
        <ObjectDetailsPanel
          key={`${selection.modelId}:${selection.localId}`}
          selection={selection}
          viewer={viewer}
          onClose={clearSelection}
        />
      )}
    </div>
  );
}
