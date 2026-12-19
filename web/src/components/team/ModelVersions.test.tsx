import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  type FindingsApi,
  type ModelVersion,
} from "@/lib/findings-api";
import { ModelVersions } from "./ModelVersions";

afterEach(cleanup);

const v1: ModelVersion = {
  system: "HVAC",
  version: 1,
  file_name: "hvac.ifc",
  size_bytes: 2_500_000,
  schema_name: "IFC4",
  element_total: 120,
  uploaded_by: "kari@example.com",
  uploaded_at: "2026-12-16T10:00:00Z",
};

function fakeApi(upload: FindingsApi["upload"]) {
  let list = [v1];
  return {
    versions: vi.fn(async () => list),
    upload: vi.fn(async (...args: Parameters<FindingsApi["upload"]>) => {
      const made = await upload(...args);
      list = [made, ...list];
      return made;
    }),
    clashes: vi.fn(async () => ({})),
    changes: vi.fn(async () => ({})),
  } as unknown as FindingsApi & { upload: ReturnType<typeof vi.fn> };
}

function choose(name: string, size = 10) {
  const file = new File(["x".repeat(size)], name);
  fireEvent.change(screen.getByLabelText("IFC file"), {
    target: { files: [file] },
  });
  return file;
}

describe("ModelVersions", () => {
  it("lists versions and uploads a new one with progress", async () => {
    let report: (f: number) => void = () => {};
    let finish: (v: ModelVersion) => void = () => {};
    const api = fakeApi(
      (_slug, _system, _file, onProgress) =>
        new Promise((resolve) => {
          report = onProgress;
          finish = resolve;
        }),
    );
    render(<ModelVersions slug="house" canUpload api={api} />);

    expect(await screen.findByText("HVAC v1")).toBeTruthy();
    expect(screen.getByText(/2.4 MB · 120 objects/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Building system"), {
      target: { value: " HVAC " },
    });
    const file = choose("hvac-2.ifc");
    fireEvent.submit(
      screen.getByRole("button", { name: "Upload" }).closest("form")!,
    );

    await waitFor(() => expect(api.upload).toHaveBeenCalled());
    expect(api.upload.mock.calls[0]?.slice(0, 3)).toEqual([
      "house",
      "HVAC",
      file,
    ]);
    report(0.5);
    expect(await screen.findByText("50 %")).toBeTruthy();
    report(1);
    expect(await screen.findByText("Checking the file…")).toBeTruthy();

    finish({ ...v1, version: 2, file_name: "hvac-2.ifc" });
    expect(await screen.findByText("Uploaded HVAC version 2.")).toBeTruthy();
    expect(await screen.findByText("HVAC v2")).toBeTruthy();
  });

  it("checks the file type before uploading", async () => {
    const api = fakeApi(vi.fn());
    render(<ModelVersions slug="house" canUpload api={api} />);

    fireEvent.change(await screen.findByLabelText("Building system"), {
      target: { value: "HVAC" },
    });
    choose("plan.pdf");
    fireEvent.submit(
      screen.getByRole("button", { name: "Upload" }).closest("form")!,
    );

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Choose an .ifc file.",
    );
    expect(api.upload).not.toHaveBeenCalled();
  });

  it("shows the API's reason when an upload is refused", async () => {
    const api = fakeApi(async () => {
      throw new ApiError("invalid", "fake.ifc is not a valid IFC file.");
    });
    render(<ModelVersions slug="house" canUpload api={api} />);

    fireEvent.change(await screen.findByLabelText("Building system"), {
      target: { value: "HVAC" },
    });
    choose("fake.ifc");
    fireEvent.submit(
      screen.getByRole("button", { name: "Upload" }).closest("form")!,
    );

    expect((await screen.findByRole("alert")).textContent).toBe(
      "fake.ifc is not a valid IFC file.",
    );
  });

  it("has no upload form for viewers", async () => {
    render(
      <ModelVersions slug="house" canUpload={false} api={fakeApi(vi.fn())} />,
    );

    expect(await screen.findByText("HVAC v1")).toBeTruthy();
    expect(screen.queryByLabelText("IFC file")).toBeNull();
  });
});

describe("warmChecks", () => {
  it("starts the checks the new version makes possible", async () => {
    const { warmChecks } = await import("./ModelVersions");
    const api = {
      clashes: vi.fn(async () => ({})),
      changes: vi.fn(async () => ({})),
    } as unknown as FindingsApi & {
      clashes: ReturnType<typeof vi.fn>;
      changes: ReturnType<typeof vi.fn>;
    };

    warmChecks(api, "house", { ...v1, system: "HVAC", version: 1 }, []);
    expect(api.clashes).not.toHaveBeenCalled();
    expect(api.changes).not.toHaveBeenCalled();

    warmChecks(api, "house", { ...v1, system: "Structure", version: 1 }, [
      "HVAC",
    ]);
    expect(api.clashes).toHaveBeenCalledWith("house");
    expect(api.changes).not.toHaveBeenCalled();

    warmChecks(api, "house", { ...v1, system: "HVAC", version: 2 }, ["HVAC"]);
    expect(api.changes).toHaveBeenCalledWith("house", "HVAC");
  });
});
