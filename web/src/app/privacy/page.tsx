import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

const ISSUES = "https://github.com/Khhashi/BuildView/issues";

/** What BuildView stores about people, and how to have it removed. Update it when that changes. */
export default function PrivacyPage() {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-12 text-brand-900 dark:text-brand-100 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
      <h1 className="text-2xl font-semibold">Privacy</h1>
      <p>
        BuildView is a hobby project. This page says what it stores about you
        and how to have it removed.
      </p>

      <h2>Files you open on your computer</h2>
      <p>
        IFC files you open in the{" "}
        <Link href="/viewer" className="underline">
          viewer
        </Link>{" "}
        stay on your computer. They are not uploaded.
      </p>

      <h2>When you sign in</h2>
      <ul>
        <li>
          Your name, email address and profile picture from GitHub, Google or
          Microsoft. If you sign up with email instead, your name, email address
          and a password, which is stored only as a secure hash.
        </li>
        <li>The projects you are a member of, and your role in each.</li>
        <li>
          What you add to a team project: models, drawings, findings and
          comments, with your email address as the author.
        </li>
      </ul>

      <h2>Who sees it</h2>
      <p>
        The members of a project see its models, drawings, findings and
        comments, and the email addresses of the other members.
      </p>

      <h2>Other services</h2>
      <ul>
        <li>Vercel runs the website, and Render runs the server.</li>
        <li>Neon keeps the database, and Cloudflare R2 (EU) keeps files.</li>
        <li>Resend sends the email that confirms your address.</li>
        <li>
          When you ask the AI assistant or let it draft a report, your question,
          facts about the model and the project&apos;s findings (titles,
          descriptions and comments) are sent to Anthropic or Google to get an
          answer.
        </li>
      </ul>

      <h2>Cookies</h2>
      <p>
        One cookie keeps you signed in. The browser tab also remembers view
        choices, such as the zoom on a drawing, until you close it. There is no
        tracking and no advertising.
      </p>

      <h2>Removing your data</h2>
      <p>
        Data is kept until it is removed. To have your account and data removed,
        open an issue on{" "}
        <a href={ISSUES} className="underline">
          GitHub
        </a>
        .
      </p>
    </article>
  );
}
