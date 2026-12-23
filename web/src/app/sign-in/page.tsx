import type { Metadata } from "next";
import Link from "next/link";
import { EmailSignIn } from "@/components/auth/EmailSignIn";
import { SignInButtons } from "@/components/auth/SignInButtons";
import { signInProviders } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  const providers = signInProviders();

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold text-brand-900 dark:text-brand-100">
        Sign in to BuildView
      </h1>
      {providers.length > 0 ? (
        <>
          <p className="text-brand-900/80 dark:text-brand-300">
            Use your work or personal account. You see the projects you are a
            member of.
          </p>
          {providers.some((p) => p.id === "email") && <EmailSignIn />}
          <SignInButtons
            providers={providers.filter((p) => p.id !== "email")}
          />
          <Link href="/privacy" className="text-sm underline">
            How BuildView uses your data
          </Link>
        </>
      ) : (
        <p className="text-brand-900/80 dark:text-brand-300">
          Sign-in is not set up on this site yet. You can still look at the{" "}
          <Link href="/projects" className="underline">
            sample projects
          </Link>{" "}
          and open your own IFC files.
        </p>
      )}
    </div>
  );
}
