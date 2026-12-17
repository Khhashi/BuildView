import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { authConfigFrom, type Provider } from "./auth-config";
import { authOptions } from "./auth-options";

function createAuth() {
  const config = authConfigFrom(process.env);
  if (!config) return null;
  const options = authOptions(config);
  return betterAuth({
    ...options,
    // nextCookies lets server actions set the session cookie. It goes last.
    plugins: [...(options.plugins ?? []), nextCookies()],
  });
}

let cached: ReturnType<typeof createAuth> | undefined;

/** The Better Auth instance, or null when sign-in is not set up. */
export function getAuth() {
  if (cached === undefined) cached = createAuth();
  return cached;
}

/** Providers people can sign in with. Empty when sign-in is not set up. */
export function signInProviders(): Provider[] {
  return authConfigFrom(process.env)?.providers ?? [];
}
