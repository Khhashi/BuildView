"use client";

import { useState } from "react";
import type { Provider } from "@/lib/auth-config";
import { authClient } from "@/lib/auth-client";

/** One button for each sign-in provider. Each one leaves for the provider's page. */
export function SignInButtons({ providers }: { providers: Provider[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(provider: Provider) {
    setBusy(provider.id);
    setError(null);
    const result = await authClient.signIn.social({
      provider: provider.id,
      callbackURL: "/projects",
    });
    if (result.error) {
      setError(`Could not sign in with ${provider.label}. Try again.`);
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {providers.map((provider) => (
        <button
          key={provider.id}
          type="button"
          disabled={busy !== null}
          onClick={() => signIn(provider)}
          className="rounded-md border border-brand-300 px-4 py-2.5 font-medium text-brand-900 hover:bg-brand-50 disabled:opacity-60 dark:border-brand-500/50 dark:text-brand-100 dark:hover:bg-brand-900"
        >
          {busy === provider.id ? "Opening…" : `Sign in with ${provider.label}`}
        </button>
      ))}
      {error && (
        <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
