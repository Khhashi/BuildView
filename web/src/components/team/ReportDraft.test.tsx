import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AiAnswer, FindingsApi } from "@/lib/findings-api";
import { ReportDraft } from "./ReportDraft";

afterEach(cleanup);

const draft: AiAnswer = {
  answer: "One clash needs attention [finding:2].",
  evidence: [
    {
      id: "finding:2",
      label: "Finding #2: Duct in wall",
      kind: "finding",
      finding: 2,
    },
  ],
  unsupported: ["The contractor will fix it next week."],
  review_notice: "AI draft. A qualified engineer must check it.",
  provider: "gemini",
};

describe("ReportDraft", () => {
  it("writes a summary of the shown findings in the chosen language", async () => {
    const api = {
      aiStatus: vi.fn(async () => ({
        enabled: true,
        provider: "gemini",
        review_notice: "",
      })),
      reportDraft: vi.fn(async () => draft),
    } as unknown as FindingsApi & { reportDraft: ReturnType<typeof vi.fn> };
    render(<ReportDraft api={api} slug="house" findings={[2, 5]} />);

    fireEvent.change(await screen.findByLabelText("Language"), {
      target: { value: "Norwegian" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Write a summary with AI" }),
    );

    expect(await screen.findByText(draft.review_notice)).toBeTruthy();
    expect(api.reportDraft).toHaveBeenCalledWith("house", [2, 5], "Norwegian");
    expect(
      screen.getByRole("link", { name: "[#2]" }).getAttribute("href"),
    ).toBe("/projects/house/model?finding=2");
    expect(
      screen.getByText("The contractor will fix it next week."),
    ).toBeTruthy();
  });

  it("is hidden without the AI assistant", async () => {
    const api = {
      aiStatus: vi.fn(async () => ({
        enabled: false,
        provider: null,
        review_notice: "",
      })),
    } as unknown as FindingsApi;
    const { container } = render(
      <ReportDraft api={api} slug="house" findings={[1]} />,
    );
    await vi.waitFor(() => expect(api.aiStatus).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });
});
