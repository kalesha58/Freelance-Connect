import { SectionHeading } from "../ui/SectionHeading";

const PROFESSIONAL_POINTS = [
  "Find and apply to jobs that fit your skills",
  "Build a standout portfolio with media and tags",
  "Message clients, send proposals, and track wins",
  "Grow with insights, boosts, and subscription tools",
] as const;

const HIRING_POINTS = [
  "Post structured jobs with budget and deadlines",
  "Discover professionals with portfolios and reviews",
  "Manage applicants and chat in one workflow",
  "Hire with confidence using ratings and trust signals",
] as const;

export function AudienceSection() {
  return (
    <section
      className="border-b border-border bg-muted/30 py-20 sm:py-28"
      aria-labelledby="audience-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          headingId="audience-heading"
          eyebrow="Built for both sides"
          title="Whether you hire or hustle"
          description="Kaam Hub Connect gives freelancers and hiring partners the same polished experience — with role-specific superpowers."
        />
        <div className="mt-16 grid gap-8 lg:grid-cols-2">
          <article
            id="freelancers"
            className="scroll-mt-20 rounded-2xl border border-border bg-surface p-8 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm"
                aria-hidden
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground">
                  For Pros & Freelancers
                </h3>
                <span className="text-xs font-medium text-primary">Skilled Talent</span>
              </div>
            </div>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              Skilled professionals who want to showcase work, land jobs, and
              earn on their terms.
            </p>
            <ul className="mt-6 space-y-3">
              {PROFESSIONAL_POINTS.map((item) => (
                <li key={item} className="flex gap-3 text-foreground">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    aria-hidden
                  />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </article>
          <article
            id="businesses"
            className="scroll-mt-20 rounded-2xl border border-border bg-surface p-8 shadow-sm ring-1 ring-accent/10"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent shadow-sm"
                aria-hidden
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground">
                  For Hiring Partners
                </h3>
                <span className="text-xs font-medium text-accent">Clients & Teams</span>
              </div>
            </div>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              Teams and individuals who need talent fast — without sacrificing
              quality or visibility.
            </p>
            <ul className="mt-6 space-y-3">
              {HIRING_POINTS.map((item) => (
                <li key={item} className="flex gap-3 text-foreground">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden
                  />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
