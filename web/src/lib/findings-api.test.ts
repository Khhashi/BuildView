import { describe, expect, it, vi } from "vitest";
import {
  formatSize,
  latestVersions,
  type ModelVersion,
  findingAbout,
  ApiError,
  findingsApi,
  sortFindings,
  type Finding,
} from "./findings-api";

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("findingsApi", () => {
  it("sends a drawing as form data, without a JSON content type", async () => {
    const fetch = vi.fn(async () => reply(201, { id: "d1" }));
    const api = findingsApi({
      baseUrl: "https://api.test",
      getToken: async () => "t0k",
      fetch,
    });

    await api.addDrawing("house", "Plan", new File(["%PDF-"], "plan.pdf"));

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.test/projects/house/drawings");
    expect(init.headers).toEqual({ Authorization: "Bearer t0k" });
    const form = init.body as FormData;
    expect(form.get("name")).toBe("Plan");
    expect((form.get("file") as File).name).toBe("plan.pdf");
  });

  it("sends the sign-in token and JSON body", async () => {
    const fetch = vi.fn(async () => reply(201, { number: 3 }));
    const api = findingsApi({
      baseUrl: "https://api.test",
      getToken: async () => "t0k",
      fetch,
    });

    await api.fromClash("my house", { overlap_mm: 1 });

    expect(fetch).toHaveBeenCalledWith(
      "https://api.test/projects/my%20house/findings/from-clash",
      {
        method: "POST",
        body: '{"overlap_mm":1}',
        headers: {
          Authorization: "Bearer t0k",
          "Content-Type": "application/json",
        },
      },
    );
  });

  it("does not call the API when nobody is signed in", async () => {
    const fetch = vi.fn();
    const api = findingsApi({ baseUrl: "", getToken: async () => null, fetch });

    await expect(api.list("house")).rejects.toMatchObject({
      problem: "signed-out",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [401, "signed-out"],
    [404, "not-found"],
    [409, "taken"],
    [422, "invalid"],
    [503, "not-set-up"],
    [500, "offline"],
  ])("turns %i into %s with the API's message", async (status, problem) => {
    const fetch = vi.fn(async () => reply(status, { detail: "Because." }));
    const api = findingsApi({ baseUrl: "", getToken: async () => "t", fetch });

    const error = await api.list("house").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ problem, message: "Because." });
  });

  it("says when the API cannot be reached", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const api = findingsApi({ baseUrl: "", getToken: async () => "t", fetch });

    await expect(api.list("house")).rejects.toMatchObject({
      problem: "offline",
    });
  });
});

describe("sortFindings", () => {
  const f = (
    number: number,
    priority: Finding["priority"],
    status: Finding["status"],
  ) => ({ number, priority, status }) as Finding;

  it("puts open work first, then by priority, then newest", () => {
    const sorted = sortFindings([
      f(1, "high", "closed"),
      f(2, "low", "open"),
      f(3, "high", "in_progress"),
      f(4, "low", "open"),
      f(5, "medium", "resolved"),
    ]);
    expect(sorted.map((x) => x.number)).toEqual([3, 4, 2, 1, 5]);
  });
});

describe("findingAbout", () => {
  const made = {
    number: 4,
    objects: [
      { system: "HVAC", guid: "a", ifc_class: "" },
      { system: "Structure", guid: "b", ifc_class: "" },
    ],
  } as Finding;

  it("finds a finding about all the objects", () => {
    const both = [
      { system: "HVAC", guid: "a" },
      { system: "Structure", guid: "b" },
    ];
    expect(findingAbout([made], both)).toBe(4);
    expect(findingAbout([made], [{ system: "HVAC", guid: "a" }])).toBe(4);
  });

  it("needs the same system and GlobalId", () => {
    expect(
      findingAbout([made], [{ system: "Structure", guid: "a" }]),
    ).toBeUndefined();
    expect(findingAbout([], [{ system: "HVAC", guid: "a" }])).toBeUndefined();
  });
});

describe("latestVersions and formatSize", () => {
  const v = (system: string, version: number) =>
    ({ system, version }) as ModelVersion;

  it("keeps the newest version of each system, by name", () => {
    const latest = latestVersions([
      v("Structure", 1),
      v("HVAC", 1),
      v("HVAC", 3),
      v("HVAC", 2),
    ]);
    expect(latest.map((x) => `${x.system} ${x.version}`)).toEqual([
      "HVAC 3",
      "Structure 1",
    ]);
  });

  it("writes sizes people can read", () => {
    expect(formatSize(200)).toBe("1 KB");
    expect(formatSize(850 * 1024)).toBe("850 KB");
    expect(formatSize(13_000_000)).toBe("12.4 MB");
  });
});

describe("findingsApi files", () => {
  it("downloads BCF with the token and the chosen statuses", async () => {
    const file = new Blob(["zip"], { type: "application/zip" });
    const response = new Response(file, { status: 200 });
    vi.spyOn(response, "blob").mockResolvedValue(file);
    const fetch = vi.fn(async () => response);
    const api = findingsApi({
      baseUrl: "https://api.test",
      getToken: async () => "t",
      fetch,
    });

    const blob = await api.bcf("house", ["open", "closed"]);

    expect(blob).toBe(file);
    expect(fetch).toHaveBeenCalledWith(
      "https://api.test/projects/house/findings.bcf?status=open&status=closed",
      { headers: { Authorization: "Bearer t" } },
    );
  });
});
