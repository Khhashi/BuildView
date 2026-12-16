"use client";

import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";

/** Browser side of sign-in. Talks to /api/auth on this site. */
export const authClient = createAuthClient({ plugins: [jwtClient()] });

/**
 * A short-lived token for the BuildView API, or null when nobody is signed in.
 * The API checks it with this site's public keys.
 */
export async function apiToken(): Promise<string | null> {
  const { data } = await authClient.token();
  return data?.token ?? null;
}
