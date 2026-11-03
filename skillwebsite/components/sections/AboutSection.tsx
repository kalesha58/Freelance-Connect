import { SectionHeading } from "../ui/SectionHeading";

export function AboutSection() {
  return (
    <section
      id="about"
      className="scroll-mt-20 py-20 sm:py-28"
      aria-labelledby="about-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <SectionHeading
            headingId="about-heading"
            eyebrow="About Kaam Hub Connect"
            title="Marketplace DNA, product discipline"
            description="We believe hiring should feel as natural as messaging a colleague — and that freelancers deserve tools that respect their craft."
          />
          <p className="mt-8 text-lg leading-relaxed text-muted-foreground">
            Kaam Hub Connect exists to shorten the distance between great work and the
            people who need it. Our roadmap blends real-time collaboration,
            transparent earnings, and thoughtful growth features so
            professionals and hiring partners can focus on outcomes — not
            overhead.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Whether you&apos;re staffing a sprint or building a freelance career,
            we&apos;re building the platform to match.
          </p>
        </div>

        {/* Founder & Leadership Spotlight */}
        <div className="mx-auto mt-16 max-w-3xl">
          <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-b from-surface via-surface to-muted/30 p-8 sm:p-10 shadow-sm">
            <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:text-left gap-6">
              {/* Founder Avatar / Monogram */}
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary to-accent p-0.5 shadow-md">
                <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-background text-2xl font-extrabold text-primary">
                  H
                </div>
                <div
                  className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow-sm ring-2 ring-background"
                  title="Verified Founder"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>

              {/* Founder Info & Statement */}
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">Harsha</h3>
                    <p className="text-sm font-medium text-primary">
                      Founder & Lead Visionary, Kaam Hub Connect
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    Platform Founder
                  </span>
                </div>

                <blockquote className="mt-4 text-base italic leading-relaxed text-foreground/90">
                  &ldquo;We founded Kaam Hub Connect to build an authentic, high-trust freelance network where skilled professionals earn what they deserve and businesses hire top talent without friction or unnecessary overhead.&rdquo;
                </blockquote>

                <div className="mt-6 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Direct Client-Freelancer Collaboration
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Verified Portfolios
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    Transparent Earnings
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
