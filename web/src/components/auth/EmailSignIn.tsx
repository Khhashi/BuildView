"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function EmailSignIn() {
  const router = useRouter();
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    setBusy(true);
    setMessage("");
    try {
      const result = register
        ? await authClient.signUp.email({
            email,
            password,
            name: String(data.get("name")).trim(),
            callbackURL: "/sign-in",
          })
        : await authClient.signIn.email({ email, password });
      if (
        result.error?.code === "EMAIL_NOT_VERIFIED" ||
        (register && !result.error)
      ) {
        setRegister(false);
        setMessage(
          "Check your inbox for a verification link, then sign in. If you already have an account, sign in directly.",
        );
      } else if (result.error) {
        setMessage(
          result.error.status >= 500
            ? "Unable to complete your request. Please try again later."
            : result.error.message || "Check your details and try again.",
        );
      } else {
        router.replace("/projects");
      }
    } catch {
      setMessage("Could not reach BuildView. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field =
    "mt-1 block w-full rounded-md border border-brand-500 bg-transparent px-3 py-2 dark:border-brand-300/60";
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {register && (
        <label>
          Name
          <input name="name" autoComplete="name" required className={field} />
        </label>
      )}
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className={field}
        />
      </label>
      <label>
        Password{register && " (at least 12 characters)"}
        <input
          name="password"
          type="password"
          minLength={register ? 12 : undefined}
          autoComplete={register ? "new-password" : "current-password"}
          required
          className={field}
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="rounded-md bg-brand-900 px-4 py-2.5 font-medium text-white disabled:opacity-60"
      >
        {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
      </button>
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
      <button
        type="button"
        disabled={busy}
        className="underline"
        onClick={() => {
          setMessage("");
          setRegister(!register);
        }}
      >
        {register ? "Already registered? Sign in" : "Create an account"}
      </button>
    </form>
  );
}
