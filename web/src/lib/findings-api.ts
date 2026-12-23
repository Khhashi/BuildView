/**
 * Calls to the BuildView API for projects and findings. Each call sends a
 * short-lived sign-in token. The shapes match api/buildview_api/projects_router.py.
 */

export type Priority = "low" | "medium" | "high";
export type FindingStatus = "open" | "in_progress" | "resolved" | "closed";
export type Role = "viewer" | "editor" | "owner";

export type FindingObject = { system: string; guid: string; ifc_class: string };

export type Finding = {
  number: number;
  title: string;
  description: string;
  priority: Priority;
  status: FindingStatus;
  created_by: string;
  created_at: string;
  /** Email of the member responsible, if anyone. */
  assignee?: string | null;
  /** "2027-01-15", if set. */
  due_date?: string | null;
  objects: FindingObject[];
  comment_count: number;
  /** A spot on a drawing, if the finding is pinned to one. */
  pin?: Pin | null;
};

/** A spot on a drawing: the page from 1, and x and y from 0 (left, top) to 1. */
export type Pin = { drawing_id: string; page: number; x: number; y: number };

/** Only the fields given change; null clears assignee or due_date. */
export type FindingChanges = {
  priority?: Priority;
  status?: FindingStatus;
  title?: string;
  description?: string;
  assignee?: string | null;
  due_date?: string | null;
};

export type FindingComment = {
  author: string;
  body: string;
  created_at: string;
};
export type FindingDetail = Finding & { comments: FindingComment[] };
export type ApiProject = {
  slug: string;
  name: string;
  description: string;
  role: Role;
  /** Only in the project list. */
  systems?: number;
  versions?: number;
  open_findings?: number;
};
export type ProjectMember = { email: string; role: Role };

export const ROLES: Role[] = ["viewer", "editor", "owner"];
export const ROLE_LABELS: Record<Role, string> = {
  viewer: "Viewer – can look",
  editor: "Editor – can work on findings",
  owner: "Owner – can also manage the team",
};

export const PRIORITIES: Priority[] = ["high", "medium", "low"];
export const STATUSES: FindingStatus[] = [
  "open",
  "in_progress",
  "resolved",
  "closed",
];

export const STATUS_LABELS: Record<FindingStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export type Drawing = {
  id: string;
  name: string;
  file_name: string;
  content_type: "application/pdf" | "image/png" | "image/jpeg";
  size_bytes: number;
  uploaded_by: string;
  uploaded_at: string;
};

export type ModelVersion = {
  system: string;
  version: number;
  file_name: string;
  size_bytes: number;
  schema_name: string;
  element_total: number;
  uploaded_by: string;
  uploaded_at: string;
};

/** The newest version of each system, by system name. */
export function latestVersions(versions: ModelVersion[]): ModelVersion[] {
  const latest = new Map<string, ModelVersion>();
  for (const v of versions) {
    const current = latest.get(v.system);
    if (!current || v.version > current.version) latest.set(v.system, v);
  }
  return [...latest.values()].sort((a, b) => a.system.localeCompare(b.system));
}

/** "850 KB", "12.4 MB". */
export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type AiEvidence = {
  id: string;
  label: string;
  kind: "finding" | "object";
  finding?: number | null;
  system?: string | null;
  guid?: string | null;
};

export type AiAnswer = {
  answer: string;
  evidence: AiEvidence[];
  /** Sentences without a source, and references that were removed. */
  unsupported: string[];
  review_notice: string;
  provider: string;
};

/** Splits an answer into text and the evidence it cites, e.g. "[finding:3]". */
export function answerParts(
  answer: string,
  evidence: AiEvidence[],
): ({ text: string } | { evidence: AiEvidence })[] {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  const parts: ({ text: string } | { evidence: AiEvidence })[] = [];
  let last = 0;
  for (const match of answer.matchAll(/\[((?:finding|object):[^[\]\s]+)\]/g)) {
    const found = byId.get(match[1]!);
    if (!found) continue;
    if (match.index > last)
      parts.push({ text: answer.slice(last, match.index) });
    parts.push({ evidence: found });
    last = match.index + match[0].length;
  }
  if (last < answer.length) parts.push({ text: answer.slice(last) });
  return parts;
}

/** Why a call failed, in terms the panel can act on. */
export type ApiProblem =
  | "signed-out" // No token, or the API refused it (401).
  | "not-found" // No such project, or not a member (404).
  | "taken" // The project address is used by another team (409).
  | "invalid" // The API refused the input (422).
  | "not-set-up" // The API is missing a setting (503).
  | "offline"; // The API could not be reached.

export class ApiError extends Error {
  constructor(
    readonly problem: ApiProblem,
    message: string,
  ) {
    super(message);
  }
}

const PROBLEMS: Record<number, ApiProblem> = {
  429: "invalid",
  502: "offline",
  401: "signed-out",
  404: "not-found",
  409: "taken",
  413: "invalid",
  415: "invalid",
  422: "invalid",
  503: "not-set-up",
};

export type ApiOptions = {
  baseUrl: string;
  /** Resolves to a sign-in token, or null when nobody is signed in. */
  getToken: () => Promise<string | null>;
  fetch?: typeof fetch;
};

async function detailOf(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail)) return "Some of the input is not valid.";
  } catch {
    // Not JSON.
  }
  return `The server answered ${response.status}.`;
}

export function findingsApi({
  baseUrl,
  getToken,
  fetch: doFetch = fetch,
}: ApiOptions) {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken();
    if (!token) throw new ApiError("signed-out", "Sign in to see findings.");
    let response: Response;
    try {
      response = await doFetch(`${baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          // FormData sets its own type, with the boundary between parts.
          ...(typeof init.body === "string"
            ? { "Content-Type": "application/json" }
            : {}),
        },
      });
    } catch {
      throw new ApiError(
        "offline",
        "Could not reach the BuildView API. Try again.",
      );
    }
    if (!response.ok) {
      const problem = PROBLEMS[response.status] ?? "offline";
      throw new ApiError(problem, await detailOf(response));
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  /** Downloads a file (not JSON) from the API with the sign-in token. */
  async function file(path: string): Promise<Blob> {
    const token = await getToken();
    if (!token) throw new ApiError("signed-out", "Sign in to download this.");
    let response: Response;
    try {
      response = await doFetch(`${baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      throw new ApiError(
        "offline",
        "Could not reach the BuildView API. Try again.",
      );
    }
    if (!response.ok) {
      throw new ApiError(
        PROBLEMS[response.status] ?? "offline",
        await detailOf(response),
      );
    }
    return response.blob();
  }

  const json = (body: unknown) => JSON.stringify(body);
  const base = (slug: string) => `/projects/${encodeURIComponent(slug)}`;

  return {
    project: (slug: string) => call<ApiProject>(base(slug)),
    createProject: (slug: string, name: string) =>
      call<ApiProject>("/projects", {
        method: "POST",
        body: json({ slug, name }),
      }),
    members: (slug: string) => call<ProjectMember[]>(`${base(slug)}/members`),
    setMember: (slug: string, email: string, role: Role) =>
      call<ProjectMember>(`${base(slug)}/members`, {
        method: "PUT",
        body: json({ email, role }),
      }),
    removeMember: (slug: string, email: string) =>
      call<void>(`${base(slug)}/members/${encodeURIComponent(email)}`, {
        method: "DELETE",
      }),
    deleteProject: (slug: string) =>
      call<void>(`${base(slug)}?confirm=${encodeURIComponent(slug)}`, {
        method: "DELETE",
      }),
    aiStatus: (slug: string) =>
      call<{
        enabled: boolean;
        provider: string | null;
        review_notice: string;
      }>(`${base(slug)}/ai`),
    ask: (slug: string, question: string, finding?: number) =>
      call<AiAnswer>(`${base(slug)}/ai/ask`, {
        method: "POST",
        body: json({ question, ...(finding ? { finding } : {}) }),
      }),
    reportDraft: (slug: string, findings: number[], language: string) =>
      call<AiAnswer>(`${base(slug)}/ai/report`, {
        method: "POST",
        body: json({ findings, language }),
      }),
    myProjects: () => call<ApiProject[]>("/projects"),
    createNamedProject: (name: string) =>
      call<ApiProject>("/projects", { method: "POST", body: json({ name }) }),
    versions: (slug: string) => call<ModelVersion[]>(`${base(slug)}/models`),
    drawings: (slug: string) => call<Drawing[]>(`${base(slug)}/drawings`),
    drawingLink: (slug: string, id: string) =>
      call<{ url: string; expires_in_s: number }>(
        `${base(slug)}/drawings/${encodeURIComponent(id)}/link`,
      ),
    /** Adds a PDF, PNG or JPEG drawing. The API checks the file's type. */
    addDrawing: (slug: string, name: string, file: File) => {
      const form = new FormData();
      form.append("name", name);
      form.append("file", file);
      return call<Drawing>(`${base(slug)}/drawings`, {
        method: "POST",
        body: form,
      });
    },
    deleteDrawing: (slug: string, id: string) =>
      call<void>(`${base(slug)}/drawings/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    /** Builds an IFC model from traced walls (metres) and saves it as a version. */
    saveTraced: (
      slug: string,
      body: {
        walls: { ax: number; ay: number; bx: number; by: number }[];
        height: number;
        thickness: number;
        drawing_name: string;
        system?: string;
      },
    ) =>
      call<ModelVersion>(`${base(slug)}/models/traced`, {
        method: "POST",
        body: json(body),
      }),
    versionLink: (slug: string, system: string, version: number) =>
      call<{ url: string; expires_in_s: number }>(
        `${base(slug)}/models/${encodeURIComponent(system)}/${version}/link`,
      ),
    clashes: (slug: string, exact = false) =>
      call<unknown>(`${base(slug)}/clashes${exact ? "?exact=true" : ""}`),
    changes: (slug: string, system: string) =>
      call<unknown>(
        `${base(slug)}/models/${encodeURIComponent(system)}/changes`,
      ),
    /** Uploads an IFC file. `onProgress` gets 0–1 while the file is sent. */
    upload: async (
      slug: string,
      system: string,
      file: File,
      onProgress: (fraction: number) => void,
    ): Promise<ModelVersion> => {
      const token = await getToken();
      if (!token) throw new ApiError("signed-out", "Sign in to upload models.");
      const form = new FormData();
      form.append("system", system);
      form.append("file", file);
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${baseUrl}${base(slug)}/models`);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) onProgress(event.loaded / event.total);
        };
        xhr.onload = () => {
          let body: { detail?: unknown } = {};
          try {
            body = JSON.parse(xhr.responseText) as typeof body;
          } catch {
            // Not JSON.
          }
          if (xhr.status === 201)
            return resolve(body as unknown as ModelVersion);
          const problem =
            PROBLEMS[xhr.status] ??
            (xhr.status === 413 || xhr.status === 415 ? "invalid" : "offline");
          const message =
            typeof body.detail === "string"
              ? body.detail
              : `The upload failed (${xhr.status}). Try again.`;
          reject(new ApiError(problem, message));
        };
        xhr.onerror = () =>
          reject(
            new ApiError(
              "offline",
              "Could not reach the BuildView API. Try again.",
            ),
          );
        xhr.send(form);
      });
    },
    list: (slug: string) => call<Finding[]>(`${base(slug)}/findings`),
    /** A new finding, e.g. pinned to a spot on a drawing. Editors and owners. */
    create: (
      slug: string,
      finding: { title: string; description?: string; pin?: Pin },
    ) =>
      call<Finding>(`${base(slug)}/findings`, {
        method: "POST",
        body: json(finding),
      }),
    get: (slug: string, number: number) =>
      call<FindingDetail>(`${base(slug)}/findings/${number}`),
    fromClash: (slug: string, clash: unknown) =>
      call<Finding>(`${base(slug)}/findings/from-clash`, {
        method: "POST",
        body: json(clash),
      }),
    fromChange: (slug: string, change: unknown) =>
      call<Finding>(`${base(slug)}/findings/from-change`, {
        method: "POST",
        body: json(change),
      }),
    update: (slug: string, number: number, changes: FindingChanges) =>
      call<FindingDetail>(`${base(slug)}/findings/${number}`, {
        method: "PATCH",
        body: json(changes),
      }),
    /** The findings as a BCF 2.1 file for other BIM tools. */
    bcf: (slug: string, statuses: FindingStatus[]) =>
      file(
        `${base(slug)}/findings.bcf?${statuses.map((s) => `status=${s}`).join("&")}`,
      ),
    deleteFinding: (slug: string, number: number) =>
      call<void>(`${base(slug)}/findings/${number}`, { method: "DELETE" }),
    comment: (slug: string, number: number, body: string) =>
      call<FindingDetail>(`${base(slug)}/findings/${number}/comments`, {
        method: "POST",
        body: json({ body }),
      }),
  };
}

export type FindingsApi = ReturnType<typeof findingsApi>;

/** Open and in-progress findings first, then by priority, then newest first. */
export function sortFindings(findings: Finding[]): Finding[] {
  const done = (f: Finding) =>
    f.status === "resolved" || f.status === "closed" ? 1 : 0;
  return [...findings].sort(
    (a, b) =>
      done(a) - done(b) ||
      PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
      b.number - a.number,
  );
}

/** The number of a finding that is about all the given objects, if there is one. */
export function findingAbout(
  findings: Finding[],
  objects: { system: string; guid: string }[],
): number | undefined {
  return findings.find((finding) =>
    objects.every((o) =>
      finding.objects.some(
        (fo) => fo.system === o.system && fo.guid === o.guid,
      ),
    ),
  )?.number;
}
