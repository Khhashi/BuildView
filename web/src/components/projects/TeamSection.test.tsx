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
  type ProjectMember,
  type Role,
} from "@/lib/findings-api";
import { TeamSection } from "./TeamSection";

afterEach(cleanup);

function fakeApi(role: Role, error?: ApiError) {
  let members: ProjectMember[] = [
    { email: "kari@example.com", role: "owner" },
    { email: "ola@example.com", role: "viewer" },
  ];
  const api = {
    project: vi.fn(async () => {
      if (error) throw error;
      return { slug: "house", name: "House", description: "", role };
    }),
    members: vi.fn(async () => members),
    setMember: vi.fn(async (_slug: string, email: string, newRole: Role) => {
      members = [
        ...members.filter((m) => m.email !== email),
        { email, role: newRole },
      ];
      return { email, role: newRole };
    }),
    removeMember: vi.fn(async (_slug: string, email: string) => {
      members = members.filter((m) => m.email !== email);
    }),
  };
  return api as unknown as FindingsApi & typeof api;
}

describe("TeamSection", () => {
  it("lets owners add people, change roles and remove them", async () => {
    const api = fakeApi("owner");
    render(<TeamSection slug="house" api={api} />);

    fireEvent.change(await screen.findByLabelText("Email address"), {
      target: { value: " per@example.com " },
    });
    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "viewer" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("per@example.com")).toBeTruthy();
    expect(api.setMember).toHaveBeenCalledWith(
      "house",
      "per@example.com",
      "viewer",
    );

    fireEvent.change(screen.getByLabelText("Role of ola@example.com"), {
      target: { value: "editor" },
    });
    await waitFor(() =>
      expect(api.setMember).toHaveBeenCalledWith(
        "house",
        "ola@example.com",
        "editor",
      ),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Remove ola@example.com" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("ola@example.com")).toBeNull(),
    );
  });

  it("shows the team to others without changing it", async () => {
    render(<TeamSection slug="house" api={fakeApi("editor")} />);

    expect(await screen.findByText("kari@example.com")).toBeTruthy();
    expect(screen.queryByLabelText("Email address")).toBeNull();
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });

  it("shows the API's reason when a change is refused", async () => {
    const api = fakeApi("owner");
    api.removeMember.mockRejectedValueOnce(
      new ApiError("invalid", "A project needs at least one owner."),
    );
    render(<TeamSection slug="house" api={api} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove kari@example.com" }),
    );

    expect((await screen.findByRole("alert")).textContent).toBe(
      "A project needs at least one owner.",
    );
  });

  it("asks to sign in", async () => {
    render(
      <TeamSection
        slug="house"
        api={fakeApi("owner", new ApiError("signed-out", "x"))}
      />,
    );

    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
  });
});
