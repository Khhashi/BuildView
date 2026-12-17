/**
 * Sign-in settings for Better Auth. Names and uses are in /.env.example.
 *
 * Sign-in is off until a secret, a database and at least one provider are
 * set. Without them the app works as before: sample projects and local files.
 * This file only uses relative imports so scripts/migrate-auth.mts can load it.
 */

export type ProviderId = "microsoft" | "google" | "github" | "email";

export type Provider = {
  id: ProviderId;
  label: string;
};

export type AuthConfig = {
  secret: string;
  databaseUrl: string;
  baseUrl: string;
  providers: Provider[];
  mail?: { apiKey: string; from: string };
  microsoft?: { clientId: string; clientSecret: string; tenantId: string };
  github?: { clientId: string; clientSecret: string };
  google?: { clientId: string; clientSecret: string };
};

type Env = Record<string, string | undefined>;

/** The audience the API checks in each token, so tokens for other apps are refused. */
export const API_AUDIENCE = "buildview-api";

function read(env: Env, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

/** Web address of the app. Vercel gives the production domain without https://. */
export function baseUrlFrom(env: Env): string | undefined {
  const explicit = read(env, "BETTER_AUTH_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = read(env, "VERCEL_PROJECT_PRODUCTION_URL");
  if (vercel) return `https://${vercel}`;
  if (env.NODE_ENV !== "production") return "http://localhost:3000";
  return undefined;
}

/** Sign-in settings, or null when sign-in is not set up. */
export function authConfigFrom(env: Env): AuthConfig | null {
  const secret = read(env, "BETTER_AUTH_SECRET");
  const databaseUrl = read(env, "DATABASE_URL");
  const baseUrl = baseUrlFrom(env);
  if (!secret || !databaseUrl || !baseUrl) return null;

  const config: AuthConfig = { secret, databaseUrl, baseUrl, providers: [] };

  const apiKey = read(env, "RESEND_API_KEY");
  const from = read(env, "AUTH_EMAIL_FROM");
  if (apiKey && from) {
    config.mail = { apiKey, from };
    config.providers.push({ id: "email", label: "Email" });
  }

  const msId = read(env, "MICROSOFT_CLIENT_ID");
  const msSecret = read(env, "MICROSOFT_CLIENT_SECRET");
  if (msId && msSecret) {
    config.microsoft = {
      clientId: msId,
      clientSecret: msSecret,
      // "common" lets people sign in with work, school and personal accounts.
      tenantId: read(env, "MICROSOFT_TENANT_ID") ?? "common",
    };
    config.providers.push({ id: "microsoft", label: "Microsoft" });
  }

  const googleId = read(env, "GOOGLE_CLIENT_ID");
  const googleSecret = read(env, "GOOGLE_CLIENT_SECRET");
  if (googleId && googleSecret) {
    config.google = { clientId: googleId, clientSecret: googleSecret };
    config.providers.push({ id: "google", label: "Google" });
  }

  const githubId = read(env, "GITHUB_CLIENT_ID");
  const githubSecret = read(env, "GITHUB_CLIENT_SECRET");
  if (githubId && githubSecret) {
    config.github = { clientId: githubId, clientSecret: githubSecret };
    config.providers.push({ id: "github", label: "GitHub" });
  }

  return config.providers.length > 0 ? config : null;
}
