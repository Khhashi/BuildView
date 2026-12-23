import { describe, expect, it } from "vitest";
import config from "../next.config";

describe("security headers", () => {
  it("stop other sites from framing BuildView on every page", async () => {
    const rules = (await config.headers?.()) ?? [];
    const all = rules.find((rule) => rule.source === "/:path*");
    const value = (key: string) =>
      all?.headers.find((header) => header.key === key)?.value;
    expect(value("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(value("X-Frame-Options")).toBe("DENY");
    expect(value("X-Content-Type-Options")).toBe("nosniff");
  });
});
