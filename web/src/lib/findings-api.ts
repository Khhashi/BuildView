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
  objects: FindingObject[];
  comment_count: number;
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
  401: "signed-out",
  404: "not-found",
  409: "taken",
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
          ...(init.body ? { "Content-Type": "application/json" } : {}),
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
    return (await response.json()) as T;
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
    list: (slug: string) => call<Finding[]>(`${base(slug)}/findings`),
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
    update: (
      slug: string,
      number: number,
      changes: { priority?: Priority; status?: FindingStatus },
    ) =>
      call<FindingDetail>(`${base(slug)}/findings/${number}`, {
        method: "PATCH",
        body: json(changes),
      }),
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
