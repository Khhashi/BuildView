import { beforeEach, describe, expect, it, vi } from "vitest";

const destroy = vi.fn(async () => {});
const render = vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
let pageAnswers: Array<(page: unknown) => void> = [];
let opened: () => Promise<unknown>;

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: {},
  getDocument: vi.fn(() => ({ promise: opened(), destroy })),
}));

const fakePage = {
  getViewport: ({ scale }: { scale: number }) => ({
    width: 100 * scale,
    height: 50 * scale,
  }),
  render,
};

beforeEach(() => {
  vi.clearAllMocks();
  pageAnswers = [];
  opened = async () => ({
    numPages: 2,
    getPage: () => new Promise((resolve) => pageAnswers.push(resolve)),
  });
});

describe("openPdf", () => {
  it("stops the worker when the file is not a real PDF", async () => {
    opened = async () => {
      throw new Error("Invalid PDF structure");
    };
    const { openPdf } = await import("./pdf");
    await expect(openPdf(new ArrayBuffer(4))).rejects.toThrow("Invalid PDF");
    expect(destroy).toHaveBeenCalled();
  });

  it("draws only the newest page when an older one answers last", async () => {
    const { openPdf } = await import("./pdf");
    const pdf = await openPdf(new ArrayBuffer(4));
    const canvas = document.createElement("canvas");

    const first = pdf.draw(1, canvas, 200);
    const second = pdf.draw(2, canvas, 200);
    await vi.waitFor(() => expect(pageAnswers).toHaveLength(2));
    pageAnswers[1]?.(fakePage);
    await second;
    pageAnswers[0]?.(fakePage);
    await first;

    expect(render).toHaveBeenCalledTimes(1);
  });

  it("does nothing after it is closed", async () => {
    const { openPdf } = await import("./pdf");
    const pdf = await openPdf(new ArrayBuffer(4));
    pdf.close();
    await pdf.draw(1, document.createElement("canvas"), 200);
    expect(pageAnswers).toHaveLength(0);
    expect(render).not.toHaveBeenCalled();
  });
});
