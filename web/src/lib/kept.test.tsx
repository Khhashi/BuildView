import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { keepFor, readKept, useKept, writeKept } from "./kept";

function Counter({ name = "count" }: { name?: string | null }) {
  const [count, setCount] = useKept(
    name,
    0,
    (v): v is number => typeof v === "number",
  );
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      {count}
    </button>
  );
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("useKept", () => {
  it("starts from the initial value and keeps changes in the tab", () => {
    render(<Counter />);
    const button = screen.getByRole("button");
    expect(button.textContent).toBe("0");
    act(() => button.click());
    expect(button.textContent).toBe("1");
    expect(sessionStorage.getItem("buildview:count")).toBe("1");
  });

  it("shows the kept value after a reload", () => {
    sessionStorage.setItem("buildview:count", "5");
    render(<Counter />);
    expect(screen.getByRole("button").textContent).toBe("5");
  });

  it("ignores kept values that are broken or no longer valid", () => {
    sessionStorage.setItem("buildview:count", "{not json");
    sessionStorage.setItem("buildview:other", '"text"');
    render(
      <>
        <Counter />
        <Counter name="other" />
      </>,
    );
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "0",
      "0",
    ]);
  });

  it("still works when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<Counter name="blocked" />);
    const button = screen.getByRole("button");
    act(() => button.click());
    expect(button.textContent).toBe("1");
    expect(readKept("missing", 3)).toBe(3);
  });

  it("forgets a value written as undefined", () => {
    writeKept("count", 2);
    expect(readKept("count", 0)).toBe(2);
    writeKept("count", undefined);
    expect(sessionStorage.getItem("buildview:count")).toBeNull();
  });

  it("keeps nothing without a key", () => {
    render(<Counter name={null} />);
    const button = screen.getByRole("button");
    act(() => button.click());
    expect(button.textContent).toBe("1");
    expect(sessionStorage.length).toBe(0);
  });

  it("shows a value that storage was too full to keep", () => {
    sessionStorage.setItem("buildview:full", "1");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    writeKept("full", 2);
    expect(readKept("full", 0)).toBe(2);
  });

  it("keeps each key's value apart", () => {
    writeKept("a", { n: 1 });
    writeKept("b", { n: 1 });
    expect(readKept("a", null)).not.toBe(readKept("b", null));
    expect(readKept("a", null)).toBe(readKept("a", null));
  });

  it("forgets kept text when someone else signs in or no one is", () => {
    keepFor("kari");
    writeKept("comment:house:1", "Half a sentence");
    keepFor("kari");
    expect(readKept("comment:house:1", "")).toBe("Half a sentence");
    keepFor("ola");
    expect(readKept("comment:house:1", "")).toBe("");
    writeKept("comment:house:1", "Ola's note");
    keepFor(null);
    expect(readKept("comment:house:1", "")).toBe("");
  });
});
