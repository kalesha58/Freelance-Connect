import Link from "next/link";
import { cn } from "../../lib/cn";

/**
 * Grey chrome above the list, as in the app's Jobs tab:
 * the Find work / Find talent switch (the app picks one by role), then filter chips built from the results.
 */
export function BrowseHeader({
  mode,
  search,
  category,
  filters,
  count,
}: {
  mode: "jobs" | "freelancers";
  search?: string;
  category?: string;
  filters: string[];
  count: number | null;
}) {
  const base = mode === "jobs" ? "/jobs" : "/freelancers";
  const href = (cat?: string) => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (cat) q.set("category", cat);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const chips = category && !filters.some((f) => f.toLowerCase() === category.toLowerCase()) ? [category, ...filters] : filters;

  return (
    <div className="border-b border-border bg-muted pb-3 pt-3 shadow-[0_3px_6px_rgba(0,0,0,0.04)] lg:rounded-t-card lg:border lg:border-b-0">
      <div className="mx-4 grid grid-cols-2 rounded-control bg-card p-1 ring-1 ring-border" role="tablist" aria-label="Browse">
        {[
          { key: "jobs", label: "Find work", href: "/jobs" },
          { key: "freelancers", label: "Find talent", href: "/freelancers" },
        ].map((t) => (
          <Link
            key={t.key}
            href={t.href}
            role="tab"
            aria-selected={mode === t.key}
            className={cn(
              "flex h-9 items-center justify-center rounded-sm text-sm font-semibold transition-colors",
              mode === t.key ? "bg-button-primary text-on-button-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {[undefined, ...chips].map((chip) => {
          const active = (chip ?? "").toLowerCase() === (category ?? "").toLowerCase();
          return (
            <Link
              key={chip ?? "all"}
              href={href(chip)}
              aria-current={active ? "true" : undefined}
              className={cn(
                "inline-flex h-chip shrink-0 items-center rounded-chip border px-3.5 text-sm font-semibold transition-opacity hover:opacity-80",
                active ? "border-primary bg-primary text-on-button-primary" : "border-border bg-card text-foreground",
              )}
            >
              {chip ?? "All"}
            </Link>
          );
        })}
      </div>

      {count !== null ? (
        <p className="mx-4 mt-3 text-[13px] font-semibold text-muted-foreground">
          {count} {mode === "jobs" ? (count === 1 ? "job" : "jobs") : count === 1 ? "freelancer" : "freelancers"}
          {search ? ` for “${search}”` : ""}
          {category ? ` in ${category}` : ""}
        </p>
      ) : null}
    </div>
  );
}
