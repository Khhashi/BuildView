import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Drawing, Finding, FindingsApi } from "@/lib/findings-api";
import { DrawingView } from "./DrawingView";

const draw = vi.fn(async () => {});
vi.mock("./pdf", () => ({
  openPdf: vi.fn(async () => ({ pages: 3, draw, close: vi.fn() })),
}));

beforeAll(() => {
  globalThis.ResizeObserver = class {
    constructor(private callback: () => void) {}
    observe() {
      this.callback();
    }
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

function drawing(content_type: Drawing["content_type"]): Drawing {
  return {
    id: "d1",
    name: "Ground floor plan",
    file_name: "plan",
    content_type,
    size_bytes: 1,
    uploaded_by: "kari@example.com",
    uploaded_at: "2026-12-22T08:00:00Z",
  };
}

function finding(number: number, page: number, drawing_id = "d1"): Finding {
  return {
    number,
    title: `Door ${number} too narrow`,
    description: "",
    priority: "medium",
    status: "open",
    created_by: "kari@example.com",
    created_at: "2026-12-22T08:00:00Z",
    objects: [],
    comment_count: 0,
    pin: { drawing_id, page, x: 0.25, y: 0.5 },
  };
}

function fakeApi(list: Drawing[], findings: Finding[] = [], role = "viewer") {
  return {
    drawings: vi.fn(async () => list),
    list: vi.fn(async () => findings),
    project: vi.fn(async () => ({
      slug: "house",
      name: "House",
      description: "",
      role,
    })),
    create: vi.fn(
      async (_: string, body: { title: string; pin: Finding["pin"] }) => ({
        ...finding(9, 1),
        title: body.title,
        pin: body.pin,
      }),
    ),
    drawingLink: vi.fn(async () => ({
      url: "https://files/plan",
      expires_in_s: 300,
    })),
  } as unknown as FindingsApi;
}

describe("DrawingView", () => {
  it("shows an image drawing with its name", async () => {
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("image/png")])}
      />,
    );
    const image = await screen.findByRole("img", { name: "Ground floor plan" });
    expect(image.getAttribute("src")).toBe("https://files/plan");
    expect(screen.queryByRole("button", { name: "Next page" })).toBeNull();
  });

  it("draws a PDF page by page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new ArrayBuffer(4))),
    );
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("application/pdf")])}
      />,
    );

    expect(
      await screen.findByRole("img", {
        name: "Ground floor plan, page 1 of 3",
      }),
    ).toBeTruthy();
    await vi.waitFor(() =>
      expect(draw).toHaveBeenLastCalledWith(
        1,
        expect.anything(),
        expect.any(Number),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Page 2 of 3")).toBeTruthy();
    await vi.waitFor(() =>
      expect(draw).toHaveBeenLastCalledWith(
        2,
        expect.anything(),
        expect.any(Number),
      ),
    );
  });

  it("clears a draw error once a page draws fine", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new ArrayBuffer(4))),
    );
    draw.mockRejectedValueOnce(new Error("too big"));
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("application/pdf")])}
      />,
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not draw",
    );
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await vi.waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("says so when the drawing is not in the project", async () => {
    render(<DrawingView slug="house" id="d1" api={fakeApi([])} />);
    expect((await screen.findByRole("alert")).textContent).toContain(
      "not in the project",
    );
  });

  it("zooms in and out, and draws the page at the zoomed size", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new ArrayBuffer(4))),
    );
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("application/pdf")])}
      />,
    );
    await screen.findByRole("img", { name: /page 1 of 3/ });
    expect(screen.getByText("100 %")).toBeTruthy();
    // jsdom has no scrollTo; zooming scrolls to keep the middle still.
    const scrollTo = vi.fn();
    Element.prototype.scrollTo = scrollTo;

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("125 %")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(screen.getByText("80 %")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fit width" }));
    expect(screen.getByText("100 %")).toBeTruthy();
    await vi.waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(4));
    delete (Element.prototype as Partial<Element>).scrollTo;
  });

  it("pins this page's findings where they belong, and tells about one", async () => {
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi(
          [drawing("image/png")],
          [finding(1, 1), finding(2, 2), finding(3, 1, "other")],
        )}
      />,
    );
    const pin = await screen.findByRole("button", {
      name: "Finding 1: Door 1 too narrow, Open",
    });
    expect(pin.style.left).toBe("25%");
    expect(pin.style.top).toBe("50%");
    expect(screen.queryByRole("button", { name: /^Finding 2/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Finding 3/ })).toBeNull();

    fireEvent.click(pin);
    const card = screen.getByRole("dialog", { name: "Finding 1" });
    expect(card.textContent).toContain("#1 Door 1 too narrow");
    expect(card.textContent).toContain("Open");
  });

  it("lets editors click a spot to pin a new finding there", async () => {
    // jsdom has no pointer capture.
    Element.prototype.setPointerCapture = vi.fn();
    const api = fakeApi([drawing("image/png")], [], "editor");
    render(<DrawingView slug="house" id="d1" api={api} />);
    const place = await screen.findByRole("button", { name: "Pin a finding" });
    fireEvent.click(place);
    expect(place.getAttribute("aria-pressed")).toBe("true");

    const sheet = screen.getByRole("img", {
      name: "Ground floor plan",
    }).parentElement!;
    sheet.getBoundingClientRect = () =>
      ({ left: 100, top: 50, width: 400, height: 200 }) as DOMRect;
    const frame = sheet.parentElement!;
    fireEvent.pointerDown(frame, { button: 0, clientX: 200, clientY: 100 });
    fireEvent.pointerUp(frame, { clientX: 200, clientY: 100 });

    fireEvent.change(
      screen.getByRole("textbox", { name: "What is wrong here?" }),
      {
        target: { value: "Door too narrow" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save finding" }));
    await vi.waitFor(() =>
      expect(api.create).toHaveBeenCalledWith("house", {
        title: "Door too narrow",
        pin: { drawing_id: "d1", page: 1, x: 0.25, y: 0.25 },
      }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Finding 9" }),
    ).toBeTruthy();
    delete (Element.prototype as Partial<Element>).setPointerCapture;
  });

  it("lets keyboard users place and move a pin", async () => {
    const api = fakeApi([drawing("image/png")], [], "editor");
    render(<DrawingView slug="house" id="d1" api={api} />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Pin a finding" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Place in the middle" }),
    );
    fireEvent.keyDown(screen.getByRole("button", { name: /^Pin position/ }), {
      key: "ArrowRight",
      shiftKey: true,
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "What is wrong here?" }),
      { target: { value: "Crack" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save finding" }));
    await vi.waitFor(() =>
      expect(api.create).toHaveBeenCalledWith("house", {
        title: "Crack",
        pin: { drawing_id: "d1", page: 1, x: expect.closeTo(0.55), y: 0.5 },
      }),
    );
  });

  it("offers no pinning to viewers", async () => {
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("image/png")])}
      />,
    );
    await screen.findByRole("img", { name: "Ground floor plan" });
    expect(screen.queryByRole("button", { name: "Pin a finding" })).toBeNull();
  });

  it("shows a PDF page's pins only once that page is drawn", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new ArrayBuffer(4))),
    );
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi(
          [drawing("application/pdf")],
          [finding(1, 1), finding(2, 2)],
        )}
      />,
    );
    await screen.findByRole("button", { name: /^Finding 1/ });
    // Page 2 is still being drawn: page 1 stays on screen, so do its pins.
    draw.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: /^Finding 1/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Finding 2/ })).toBeNull();
  });

  it("lets keyboard users place trace points", async () => {
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("image/png")])}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Trace walls" }));
    const cursor = screen.getByRole("button", { name: /^Trace cursor/ });
    // jsdom has no layout, so give the drawing a size.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ width: 400, height: 200 }),
    );
    fireEvent.click(cursor);
    fireEvent.keyDown(cursor, { key: "ArrowRight", shiftKey: true });
    fireEvent.click(cursor);
    expect(
      await screen.findByRole("textbox", { name: /Real length/ }),
    ).toBeTruthy();
    vi.restoreAllMocks();
  });

  it("keeps the page and zoom after a reload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new ArrayBuffer(4))),
    );
    sessionStorage.setItem("buildview:drawing:d1:page", "2");
    sessionStorage.setItem("buildview:drawing:d1:zoom", "1.5");
    render(
      <DrawingView
        slug="house"
        id="d1"
        api={fakeApi([drawing("application/pdf")])}
      />,
    );
    await screen.findByRole("img", { name: /page 2 of 3/ });
    expect(screen.getByText("150 %")).toBeTruthy();
  });
});
