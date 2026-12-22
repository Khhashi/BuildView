import Link from "next/link";

type Fact = { label: string; value: number };

/** "1 system", "2 systems": a label that agrees with its number. */
export function fact(value: number, one: string, many: string): Fact {
  return { value, label: value === 1 ? one : many };
}

/**
 * One project in a list: its name, a short description, and a few numbers
 * that say what it holds. The whole card is the link.
 */
export function ProjectCard({
  href,
  name,
  description,
  facts,
  tag,
  heading: Heading = "h2",
}: {
  href: string;
  name: string;
  description?: string;
  facts: Fact[];
  /** A short word in the corner, such as the person's role. */
  tag?: string;
  heading?: "h2" | "h3";
}) {
  return (
    <Link
      href={href}
      className="relative flex h-full flex-col rounded-lg border border-brand-100 bg-white p-4 transition-colors hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 dark:border-brand-900 dark:bg-brand-900/20 dark:focus-visible:outline-signal"
    >
      <Heading
        className={`font-semibold text-brand-900 dark:text-brand-100 ${tag ? "pr-20" : ""}`}
      >
        {name}
      </Heading>
      {description && (
        <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
          {description}
        </p>
      )}
      <dl className="mt-auto flex gap-6 pt-4 text-sm">
        {facts.map((fact) => (
          <div key={fact.label} className="flex items-baseline gap-1.5">
            <dt className="text-slate-600 dark:text-slate-300">{fact.label}</dt>
            {/* The number reads first, but a term comes before its value. */}
            <dd className="order-first text-lg font-semibold tabular-nums">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
      {/* Last in reading order, so the link's name starts with the project. */}
      {tag && (
        <span className="absolute top-4 right-4 rounded-full bg-brand-50 px-2 py-0.5 text-xs capitalize dark:bg-brand-900/60">
          {tag}
        </span>
      )}
    </Link>
  );
}
