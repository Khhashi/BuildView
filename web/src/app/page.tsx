import Link from "next/link";
import { HeroModel } from "@/components/home/HeroModel";

const examples = [
  {
    href: "/projects/sample-building",
    title: "Review model clashes",
    description: "Explore architecture, structure and HVAC in one model view.",
  },
  {
    href: "/projects/sample-building-v2",
    title: "Compare model versions",
    description: "See which elements were added, removed or changed.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-14 px-5 py-8 sm:px-8 sm:py-12 lg:py-16">
      <section className="blueprint-grid grid items-center gap-6 overflow-hidden rounded-2xl bg-blueprint p-6 text-white sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-4">
        <div>
          <p className="text-sm font-medium text-brand-300">
            Your building. Your model. One place to review it.
          </p>
          <h1 className="mt-3 max-w-xl text-4xl font-semibold text-balance sm:text-5xl xl:text-6xl">
            Bring your building into 3D
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-brand-100 sm:text-lg">
            Open your own IFC building models, inspect the details and see how
            architecture, structure and building services fit together.
          </p>
          <div className="mt-7 flex flex-col flex-wrap gap-3 sm:flex-row">
            <Link
              href="/viewer"
              className="rounded-lg bg-white px-5 py-3 text-center font-semibold text-blueprint transition-colors hover:bg-brand-100"
            >
              Open your own model
            </Link>
            <Link
              href="/projects"
              className="rounded-lg border border-brand-300/70 px-5 py-3 text-center font-semibold text-white transition-colors hover:bg-blueprint-line"
            >
              Explore projects
            </Link>
          </div>
          <p className="mt-4 max-w-md text-sm text-brand-300">
            IFC files work today. Have a PDF, PNG or JPEG floor plan? Trace its
            walls in a team project to get a simple 3D model.
          </p>
        </div>
        <HeroModel />
      </section>

      <section aria-labelledby="examples-heading">
        <div>
          <h2
            id="examples-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            See what you can do with a model
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sample projects are here to demonstrate the tools, not to limit you
            to these buildings.
          </p>
        </div>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {examples.map(({ href, title, description }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex h-full items-start justify-between gap-4 rounded-xl border border-brand-300/70 p-5 transition-colors hover:bg-brand-50 dark:border-brand-500/40 dark:hover:bg-brand-900/25"
              >
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {description}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="text-brand-900 dark:text-brand-100"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        BuildView is in early development. Review any findings before using them
        in a project.
      </p>
    </div>
  );
}
