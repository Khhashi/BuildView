import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, type Finding, type FindingsApi } from "@/lib/findings-api";
import { FindingsPanel } from "./FindingsPanel";

afterEach(cleanup);

const GUID = "2O2Fr$t4X7Zf8NOew3FLOH";

function finding(number: number, changes: Partial<Finding> = {}): Finding {
  return {
    number,
    title: `Finding ${number}`,
    description: "",
    priority: "medium",
    status: "open",
    created_by: "kari@example.com",
    created_at: "2026-12-16T10:00:00Z",
    objects: [{ system: "HVAC", guid: GUID, ifc_class: "IfcDuctSegment" }],
    comment_count: 0,
    ...changes,
  };
}

function fakeApi(overrides: Partial<FindingsApi> = {}): FindingsApi {
  return {
    project: vi.fn(async () => ({
      slug: "house",
      name: "House",
      description: "",
      role: "editor" as const,
    })),
    createProject: vi.fn(),
    members: vi.fn(async () => [
      { email: "kari@example.com", role: "owner" },
      { email: "ola@example.com", role: "editor" },
    ]),
    setMember: vi.fn(),
    removeMember: vi.fn(),
    list: vi.fn(async () => [finding(1), finding(2, { priority: "high" })]),
    get: vi.fn(async (_slug: string, number: number) => ({
      ...finding(number),
      comments: [],
    })),
    fromClash: vi.fn(),
    fromChange: vi.fn(),
    update: vi.fn(),
    comment: vi.fn(),
    ...overrides,
  } as unknown as FindingsApi;
}

function renderPanel(api: FindingsApi, onShow = vi.fn(async () => true)) {
  const onAccess = vi.fn();
  render(
    <FindingsPanel
      api={api}
      slug="house"
      name="House"
      onShow={onShow}
      version={0}
      onAccess={onAccess}
    />,
  );
  return { onShow, onAccess };
}

describe("FindingsPanel", () => {
  it("lists findings with high priority first and shows one in 3D", async () => {
    const { onShow, onAccess } = renderPanel(fakeApi());

    const rows = await screen.findAllByRole("button", { name: /^#\d/ });
    expect(rows.map((row) => row.textContent?.split("Open")[0])).toEqual([
      "#2 Finding 2",
      "#1 Finding 1",
    ]);
    expect(screen.getByRole("button", { name: /Findings \(2\)/ })).toBeTruthy();
    expect(onAccess).toHaveBeenCalledWith(true);

    fireEvent.click(rows[1]!);
    expect(onShow).toHaveBeenCalledWith(finding(1).objects);
    expect(await screen.findByLabelText("Status")).toBeTruthy();
  });

  it("asks to sign in when nobody is signed in", async () => {
    const api = fakeApi({
      project: vi.fn(async () => {
        throw new ApiError("signed-out", "Sign in.");
      }),
    });
    const { onAccess } = renderPanel(api);

    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(onAccess).toHaveBeenCalledWith(false);
  });

  it("offers to start a team project and then loads it", async () => {
    let exists = false;
    const api = fakeApi({
      project: vi.fn(async () => {
        if (!exists) throw new ApiError("not-found", "Not found.");
        return {
          slug: "house",
          name: "House",
          description: "",
          role: "owner" as const,
        };
      }),
      createProject: vi.fn(async () => {
        exists = true;
        return {
          slug: "house",
          name: "House",
          description: "",
          role: "owner" as const,
        };
      }),
      list: vi.fn(async () => []),
    });
    renderPanel(api);

    fireEvent.click(
      await screen.findByRole("button", { name: "Start a team project" }),
    );

    expect(await screen.findByText(/No findings yet/)).toBeTruthy();
    expect(api.createProject).toHaveBeenCalledWith("house", "House");
  });

  it("says when another team has the project", async () => {
    const api = fakeApi({
      project: vi.fn(async () => {
        throw new ApiError("not-found", "Not found.");
      }),
      createProject: vi.fn(async () => {
        throw new ApiError("taken", "Taken.");
      }),
    });
    renderPanel(api);

    fireEvent.click(
      await screen.findByRole("button", { name: "Start a team project" }),
    );

    expect(
      await screen.findByText(/Another team already works on this model/),
    ).toBeTruthy();
  });

  it("changes the status and adds comments", async () => {
    const api = fakeApi({
      list: vi.fn(async () => [finding(1)]),
      update: vi.fn(async () => ({
        ...finding(1, { status: "resolved" }),
        comments: [],
      })),
      comment: vi.fn(async () => ({
        ...finding(1),
        comments: [
          { author: "kari@example.com", body: "Moved it", created_at: "" },
        ],
      })),
    });
    renderPanel(api);

    fireEvent.click(await screen.findByRole("button", { name: /^#1/ }));
    fireEvent.change(await screen.findByLabelText("Status"), {
      target: { value: "resolved" },
    });
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith("house", 1, {
        status: "resolved",
      }),
    );

    fireEvent.change(screen.getByLabelText("Comment"), {
      target: { value: " Moved it " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Moved it")).toBeTruthy();
    expect(api.comment).toHaveBeenCalledWith("house", 1, "Moved it");
    expect((screen.getByLabelText("Comment") as HTMLInputElement).value).toBe(
      "",
    );
  });

  it("keeps a comment that is not sent yet after a reload", async () => {
    const api = fakeApi({ list: vi.fn(async () => [finding(1)]) });
    renderPanel(api);
    fireEvent.click(await screen.findByRole("button", { name: /^#1/ }));
    fireEvent.change(await screen.findByLabelText("Comment"), {
      target: { value: "Check the door" },
    });
    cleanup();

    renderPanel(api);
    fireEvent.click(await screen.findByRole("button", { name: /^#1/ }));
    expect(
      ((await screen.findByLabelText("Comment")) as HTMLInputElement).value,
    ).toBe("Check the door");
  });

  it("does not let viewers change findings", async () => {
    const api = fakeApi({
      project: vi.fn(async () => ({
        slug: "house",
        name: "House",
        description: "",
        role: "viewer" as const,
      })),
      list: vi.fn(async () => [finding(1)]),
    });
    const { onAccess } = renderPanel(api);

    fireEvent.click(await screen.findByRole("button", { name: /^#1/ }));

    expect(
      ((await screen.findByLabelText("Status")) as HTMLSelectElement).disabled,
    ).toBe(true);
    expect(screen.queryByLabelText("Comment")).toBeNull();
    expect(onAccess).toHaveBeenCalledWith(false);
  });
});

describe("FindingsPanel editing", () => {
  it("edits the text, sets who is responsible and when it is due", async () => {
    const updated = (changes: Partial<Finding>) => ({
      ...finding(1, changes),
      comments: [],
    });
    const api = fakeApi({
      list: vi.fn(async () => [finding(1)]),
      update: vi.fn(async (_s: string, _n: number, changes: Partial<Finding>) =>
        updated(changes),
      ),
    });
    renderPanel(api);

    fireEvent.click(await screen.findByRole("button", { name: /^#1/ }));
    fireEvent.change(await screen.findByLabelText("Responsible"), {
      target: { value: "ola@example.com" },
    });
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith("house", 1, {
        assignee: "ola@example.com",
      }),
    );
    fireEvent.change(screen.getByLabelText("Due"), {
      target: { value: "2027-01-15" },
    });
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith("house", 1, {
        due_date: "2027-01-15",
      }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Edit title and description" }),
    );
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: " New title " },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Details" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith("house", 1, {
        title: "New title",
        description: "Details",
      }),
    );
  });

  it("deletes a finding after asking", async () => {
    let list = [finding(1), finding(2)];
    const api = fakeApi({
      list: vi.fn(async () => list),
      deleteFinding: vi.fn(async (_s: string, n: number) => {
        list = list.filter((f) => f.number !== n);
      }),
    });
    renderPanel(api);

    fireEvent.click(await screen.findByRole("button", { name: /^#2/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete…" }));
    expect(
      screen.getByText("Delete finding #2 and its comments?"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^#2/ })).toBeNull(),
    );
    expect(api.deleteFinding).toHaveBeenCalledWith("house", 2);
  });
});
