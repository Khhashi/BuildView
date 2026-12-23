import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FindingsApi } from "@/lib/findings-api";
import { TeamProjects } from "./TeamProjects";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

describe("TeamProjects", () => {
  it("shows systems, versions and open findings on each card", async () => {
    const api = {
      myProjects: vi.fn(async () => [
        {
          slug: "house",
          name: "House",
          description: "",
          role: "owner",
          systems: 2,
          versions: 1,
          open_findings: 4,
        },
      ]),
    } as unknown as FindingsApi;
    render(<TeamProjects api={api} />);
    const card = await screen.findByRole("link", { name: /^House/ });
    expect(card.textContent).toContain("systems2");
    expect(card.textContent).toContain("version1");
    expect(card.textContent).toContain("open findings4");
  });
});
