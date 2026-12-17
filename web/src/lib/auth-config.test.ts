import { describe, expect, it } from "vitest";
import { authConfigFrom, baseUrlFrom } from "./auth-config";

const base = {
  BETTER_AUTH_SECRET: "secret",
  DATABASE_URL: "postgresql://localhost/db",
  NODE_ENV: "production",
  BETTER_AUTH_URL: "https://app.example.com/",
};

describe("authConfigFrom", () => {
  it("requires both mail settings for email sign-in", () => {
    const env = { ...base, RESEND_API_KEY: "test" };
    expect(authConfigFrom(env)).toBeNull();
    const config = authConfigFrom({
      ...env,
      AUTH_EMAIL_FROM: "test@example.org",
    });
    expect(config?.providers).toEqual([{ id: "email", label: "Email" }]);
  });

  it("allows GitHub sign-in without an email provider", () => {
    const env = { ...base, GITHUB_CLIENT_ID: "id" };
    expect(authConfigFrom(env)).toBeNull();

    const config = authConfigFrom({ ...env, GITHUB_CLIENT_SECRET: "secret" });
    expect(config?.providers).toEqual([{ id: "github", label: "GitHub" }]);
    expect(config?.github).toEqual({ clientId: "id", clientSecret: "secret" });
  });

  it("is off when nothing is set", () => {
    expect(authConfigFrom({})).toBeNull();
  });

  it("is off without a provider", () => {
    expect(authConfigFrom(base)).toBeNull();
  });

  it("is off without a secret or database", () => {
    const google = { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" };
    expect(
      authConfigFrom({ ...base, ...google, BETTER_AUTH_SECRET: " " }),
    ).toBeNull();
    expect(authConfigFrom({ ...base, ...google, DATABASE_URL: "" })).toBeNull();
  });

  it("needs both the id and secret of a provider", () => {
    expect(authConfigFrom({ ...base, GOOGLE_CLIENT_ID: "id" })).toBeNull();
  });

  it("lists Microsoft and Google in that order", () => {
    const config = authConfigFrom({
      ...base,
      GOOGLE_CLIENT_ID: "g",
      GOOGLE_CLIENT_SECRET: "gs",
      MICROSOFT_CLIENT_ID: "m",
      MICROSOFT_CLIENT_SECRET: "ms",
    });
    expect(config?.providers.map((p) => p.id)).toEqual(["microsoft", "google"]);
    expect(config?.microsoft?.tenantId).toBe("common");
    expect(config?.baseUrl).toBe("https://app.example.com");
  });

  it("uses the Microsoft tenant when given", () => {
    const config = authConfigFrom({
      ...base,
      MICROSOFT_CLIENT_ID: "m",
      MICROSOFT_CLIENT_SECRET: "ms",
      MICROSOFT_TENANT_ID: "organizations",
    });
    expect(config?.microsoft?.tenantId).toBe("organizations");
  });
});

describe("baseUrlFrom", () => {
  it("uses the Vercel production domain", () => {
    expect(
      baseUrlFrom({
        NODE_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app",
      }),
    ).toBe("https://x.vercel.app");
  });

  it("uses localhost in development only", () => {
    expect(baseUrlFrom({ NODE_ENV: "development" })).toBe(
      "http://localhost:3000",
    );
    expect(baseUrlFrom({ NODE_ENV: "production" })).toBeUndefined();
  });
});
