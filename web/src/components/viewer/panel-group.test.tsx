import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PanelGroup, usePanelOpen } from "./panel-group";

afterEach(cleanup);

function Panel({ id }: { id: string }) {
  const [open, setOpen, openAutomatically] = usePanelOpen(id);
  return (
    <>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {id}
      </button>
      <button onClick={openAutomatically}>auto {id}</button>
    </>
  );
}

const expanded = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-expanded");

describe("PanelGroup", () => {
  it("keeps the panel the person chose after a reload, for each project", () => {
    const panels = (keepAs?: string) => (
      <PanelGroup defaultOpen="clashes" keepAs={keepAs}>
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>
    );
    render(panels("house"));
    fireEvent.click(screen.getByRole("button", { name: "findings" }));
    cleanup();

    render(panels("house"));
    expect(expanded("findings")).toBe("true");
    expect(expanded("clashes")).toBe("false");
    cleanup();

    render(panels("barn"));
    expect(expanded("clashes")).toBe("true");
  });

  it("lets a linked finding open its panel after a restored choice", () => {
    sessionStorage.setItem("buildview:panel:house", '"clashes"');
    render(
      <PanelGroup defaultOpen="clashes" keepAs="house">
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "auto findings" }));
    expect(expanded("findings")).toBe("true");
  });

  it("keeps at most one panel open", () => {
    render(
      <PanelGroup defaultOpen="clashes">
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    expect(expanded("clashes")).toBe("true");
    expect(expanded("findings")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "findings" }));
    expect(expanded("findings")).toBe("true");
    expect(expanded("clashes")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "findings" }));
    expect(expanded("findings")).toBe("false");
    expect(expanded("clashes")).toBe("false");
  });

  it("follows a default that arrives later until a panel is used", () => {
    const { rerender } = render(
      <PanelGroup defaultOpen="findings">
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    rerender(
      <PanelGroup defaultOpen="clashes">
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    expect(expanded("clashes")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "clashes" }));
    rerender(
      <PanelGroup defaultOpen="findings">
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    expect(expanded("findings")).toBe("false");
  });

  it("keeps an automatic open when the default changes later", () => {
    const { rerender } = render(
      <PanelGroup>
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "auto findings" }));
    rerender(
      <PanelGroup defaultOpen="clashes">
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    expect(expanded("findings")).toBe("true");
  });

  it("opens automatically only until the person chooses a panel", () => {
    render(
      <PanelGroup>
        <Panel id="findings" />
        <Panel id="clashes" />
      </PanelGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "auto findings" }));
    expect(expanded("findings")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "clashes" }));
    fireEvent.click(screen.getByRole("button", { name: "auto findings" }));
    expect(expanded("clashes")).toBe("true");
    expect(expanded("findings")).toBe("false");
  });

  it("lets panels outside a group open on their own", () => {
    render(
      <>
        <Panel id="a" />
        <Panel id="b" />
      </>,
    );
    expect(expanded("a")).toBe("true");
    expect(expanded("b")).toBe("true");
  });
});
