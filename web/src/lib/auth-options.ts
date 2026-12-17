import type { BetterAuthOptions } from "better-auth";
import { jwt } from "better-auth/plugins";
import { Pool } from "pg";
import { API_AUDIENCE, type AuthConfig } from "./auth-config.ts";

/**
 * Better Auth options, shared by the app and scripts/migrate-auth.ts.
 *
 * The jwt plugin signs short tokens that the browser sends to the API. The API
 * checks them with the public keys at /api/auth/jwks, so it never needs the
 * sign-in secret or the database tables used here.
 */
export function authOptions(config: AuthConfig): BetterAuthOptions {
  const mail = config.mail;
  return {
    appName: "BuildView",
    baseURL: config.baseUrl,
    secret: config.secret,
    database: new Pool({ connectionString: config.databaseUrl, max: 3 }),
    emailAndPassword: {
      enabled: Boolean(mail),
      requireEmailVerification: true,
      minPasswordLength: 12,
    },
    emailVerification: mail
      ? {
          sendOnSignUp: true,
          sendOnSignIn: true,
          autoSignInAfterVerification: false,
          async sendVerificationEmail({ user, url }) {
            const response = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: "Bearer " + mail.apiKey,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: mail.from,
                to: [user.email],
                subject: "Verify your BuildView email",
                text:
                  "Verify your email, then sign in to BuildView:\n\n" +
                  url +
                  "\n\nIf you did not request this, ignore this email.",
              }),
              signal: AbortSignal.timeout(10000),
            });
            if (!response.ok)
              throw new Error("Could not send verification email.");
          },
        }
      : undefined,
    socialProviders: {
      ...(config.github && { github: config.github }),
      ...(config.microsoft && {
        microsoft: { ...config.microsoft, prompt: "select_account" as const },
      }),
      ...(config.google && {
        google: { ...config.google, prompt: "select_account" as const },
      }),
    },
    plugins: [
      jwt({
        jwt: {
          issuer: config.baseUrl,
          audience: API_AUDIENCE,
          expirationTime: "15m",
          // The API finds project members by email address.
          definePayload: ({ user }) => ({
            email: user.email,
            email_verified: user.emailVerified,
            name: user.name,
          }),
        },
      }),
    ],
  };
}
