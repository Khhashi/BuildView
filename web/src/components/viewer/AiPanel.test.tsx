import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerParts,
  type AiAnswer,
  type FindingsApi,
} from "@/lib/findings-api";
import { AiPanel } from "./AiPanel";

afterEach(cleanup);

const DUCT = "0DUCT00000000000000000";
const answer: AiAnswer = {
  answer: `The duct crosses the wall [finding:1]. It is a round duct [object:HVAC:${DUCT}].`,
  evidence: [
    {
      id: "finding:1",
      label: "Finding #1: Duct in wall",
      kind: "finding",
      finding: 1,
    },
    {
      id: `object:HVAC:${DUCT}`,
      label: "HVAC: duct",
      kind: "object",
      system: "HVAC",
      guid: DUCT,
    },
  ],
  unsupported: ["Lower the duct by 300 mm."],
  review_notice: "AI draft. A qualified engineer must check it.",
  provider: "gemini",
};

function fakeApi(enabled = true) {
  return {
    aiStatus: vi.fn(async () => ({
      enabled,
      provider: "gemini",
      review_notice: "",
    })),
    ask: vi.fn(async () => answer),
  } as unknown as FindingsApi & { ask: ReturnType<typeof vi.fn> };
}

describe("answerParts", () => {
  it("splits an answer into text and known evidence", () => {
    const parts = answerParts(
      "A [finding:1] and [object:X:y] end",
      answer.evidence,
    );
    expect(parts).toEqual([
      { text: "A " },
      { evidence: answer.evidence[0] },
      { text: " and [object:X:y] end" },
    ]);
  });
});

describe("AiPanel", () => {
  it("stays hidden when the assistant is not set up", async () => {
    const api = fakeApi(false);
    const { container } = render(
      <AiPanel api={api} slug="house" finding={null} onEvidence={vi.fn()} />,
    );
    await vi.waitFor(() => expect(api.aiStatus).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });

  it("explains the open finding with links to the evidence and a review notice", async () => {
    const api = fakeApi();
    const onEvidence = vi.fn();
    render(
      <AiPanel api={api} slug="house" finding={1} onEvidence={onEvidence} />,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Explain finding #1" }),
    );

    expect(await screen.findByText(answer.review_notice)).toBeTruthy();
    expect(api.ask).toHaveBeenCalledWith(
      "house",
      "Explain this finding and what the team should check.",
      1,
    );
    fireEvent.click(screen.getByRole("button", { name: "object" }));
    expect(onEvidence).toHaveBeenCalledWith(answer.evidence[1]);
    fireEvent.click(screen.getByRole("button", { name: "#1" }));
    expect(onEvidence).toHaveBeenCalledWith(answer.evidence[0]);
    expect(screen.getByText("Lower the duct by 300 mm.")).toBeTruthy();
  });

  it("asks a free question, without the finding when unticked", async () => {
    const api = fakeApi();
    render(<AiPanel api={api} slug="house" finding={2} onEvidence={vi.fn()} />);

    fireEvent.change(await screen.findByLabelText("Question for the AI"), {
      target: { value: " Which clashes are worst? " },
    });
    fireEvent.click(screen.getByLabelText("About finding #2"));
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    await screen.findByText(answer.review_notice);
    expect(api.ask).toHaveBeenCalledWith(
      "house",
      "Which clashes are worst?",
      undefined,
    );
  });
});
