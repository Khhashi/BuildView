import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("apiUrl", () => {
  it("uses the configured address without a trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.buildview.example/");
    expect(apiUrl()).toBe("https://api.buildview.example");
  });

  it("falls back to the local API during development", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(apiUrl()).toBe("http://localhost:8000");
  });

  it("explains what is missing in production", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => apiUrl()).toThrow(/NEXT_PUBLIC_API_URL is not set/);
  });
});
