import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  type FindingDetail,
  type FindingsApi,
} from "@/lib/findings-api";
import { FindingsReport } from "./FindingsReport";

afterEach(cleanup);

function detail(
  number: number,
  changes: Partial<FindingDetail> = {},
): FindingDetail {
  return {
    number,
    title: `Finding ${number}`,
    description: "",
    priority: "medium",
    status: "open",
    created_by: "kari@example.com",
    created_at: "2026-12-16T10:00:00Z",
    objects: [],
    comment_count: 0,
    comments: [],
    ...changes,
  };
}

const all = [
  detail(1, { status: "closed" }),
  detail(2, {
    comments: [
      { author: "ola@example.com", body: "Fixed on site", created_at: "" },
    ],
  }),
];

const api = {
  project: vi.fn(async () => ({
    slug: "house",
    name: "House",
    description: "",
    role: "viewer",
  })),
  list: vi.fn(async () => all),
  get: vi.fn(async (_slug: string, n: number) =>
    all.find((f) => f.number === n)!,
  ),
  aiStatus: vi.fn(async () => ({
    enabled: false,
    provider: null,
    review_notice: "",
  })),
} as unknown as FindingsApi;

describe("FindingsReport", () => {
  it("lists open work with comments and links to 3D, and can include closed findings", async () => {
    render(<FindingsReport slug="house" api={api} />);

    expect(await screen.findByText("#2 Finding 2")).toBeTruthy();
    expect(screen.getByText("Fixed on site")).toBeTruthy();
    expect(screen.queryByText("#1 Finding 1")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Show in 3D" }).getAttribute("href"),
    ).toBe("/projects/house/model?finding=2");

    fireEvent.click(screen.getByLabelText("Closed"));
    expect(await screen.findByText("#1 Finding 1")).toBeTruthy();
    expect(screen.getByText(/2 of 2 findings/)).toBeTruthy();
  });

  it("keeps the chosen statuses after a reload", async () => {
    render(<FindingsReport slug="house" api={api} />);
    fireEvent.click(await screen.findByLabelText("Closed"));
    cleanup();

    render(<FindingsReport slug="house" api={api} />);
    expect(await screen.findByText("#1 Finding 1")).toBeTruthy();
    expect((screen.getByLabelText("Closed") as HTMLInputElement).checked).toBe(
      true,
    );
  });
});

describe("FindingsReport signed out", () => {
  it("offers a way to sign in", async () => {
    const signedOut = {
      ...api,
      project: vi.fn(async () => {
        throw new ApiError("signed-out", "Sign in first.");
      }),
    } as unknown as FindingsApi;
    render(<FindingsReport slug="house" api={signedOut} />);

    expect(
      (await screen.findByRole("link", { name: "Sign in" })).getAttribute(
        "href",
      ),
    ).toBe("/sign-in");
  });
});

describe("FindingsReport BCF", () => {
  it("downloads the shown statuses as BCF", async () => {
    const bcf = vi.fn(async () => new Blob(["zip"]));
    const withBcf = { ...api, bcf } as unknown as FindingsApi;
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    render(<FindingsReport slug="house" api={withBcf} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Download BCF" }),
    );

    await vi.waitFor(() =>
      expect(bcf).toHaveBeenCalledWith("house", ["open", "in_progress"]),
    );
  });

  it("says how to add a finding when the project has none", async () => {
    const empty = { ...api, list: vi.fn(async () => []) } as typeof api;
    render(<FindingsReport slug="house" api={empty} />);
    expect(
      await screen.findByText(/This project has no findings yet/),
    ).toBeTruthy();
    expect(screen.queryByText(/Tick more statuses/)).toBeNull();
  });
});
