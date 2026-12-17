// @vitest-environment node
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { expect, it, vi } from "vitest";
import { authOptions } from "./auth-options";

it("requires the verification link before issuing an email session", async () => {
  const options = authOptions({
    secret: crypto.randomUUID(),
    baseUrl: "https://app.example.com",
    databaseUrl: "postgresql://localhost/test",
    providers: [{ id: "email", label: "Email" }],
    mail: { apiKey: "test", from: "accounts@example.com" },
  });
  const auth = betterAuth({
    ...options,
    database: memoryAdapter({
      user: [],
      account: [],
      session: [],
      verification: [],
      jwks: [],
    }),
  });
  const send = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response("{}"));
  const credentials = {
    email: "test@example.com",
    password: crypto.randomUUID(),
  };
  try {
    const signup = await auth.api.signUpEmail({
      body: { ...credentials, name: "Test" },
    });
    expect(signup.token).toBeNull();
    await expect(
      auth.api.signInEmail({ body: credentials }),
    ).rejects.toMatchObject({ body: { code: "EMAIL_NOT_VERIFIED" } });
    expect(send).toHaveBeenCalledTimes(2);
    const message = JSON.parse(String(send.mock.calls[1]?.[1]?.body));
    expect(message.to).toEqual([credentials.email]);
    const link = new URL(message.text.split("\n\n")[1]);
    expect(link.origin).toBe(options.baseURL);
    await auth.api.verifyEmail({
      query: { token: link.searchParams.get("token")! },
    });
    const login = await auth.api.signInEmail({ body: credentials });
    expect(login.user.emailVerified).toBe(true);
    expect(login.token).toBeTruthy();
  } finally {
    send.mockRestore();
  }
});
