import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FindingsApi } from "@/lib/findings-api";
import { DeleteProject } from "./DeleteProject";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(cleanup);

describe("DeleteProject", () => {
  it("deletes only after the address is typed", async () => {
    const api = {
      deleteProject: vi.fn(async () => undefined),
    } as unknown as FindingsApi;
    render(<DeleteProject slug="storgata-12" api={api} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Delete this project…" }),
    );
    const confirm = screen.getByRole("button", {
      name: "Delete for good",
    }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Project address to confirm"), {
      target: { value: "storgata" },
    });
    expect(confirm.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Project address to confirm"), {
      target: { value: "storgata-12" },
    });
    fireEvent.click(confirm);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/projects"));
    expect(api.deleteProject).toHaveBeenCalledWith("storgata-12");
  });
});
