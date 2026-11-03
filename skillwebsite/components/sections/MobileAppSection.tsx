import Image from "next/image";
import { SectionHeading } from "../ui/SectionHeading";

export function MobileAppSection() {
  return (
    <section
      id="mobile"
      className="scroll-mt-20 border-b border-border py-20 sm:py-28"
      aria-labelledby="mobile-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 mx-auto w-full max-w-xl lg:order-1 lg:mx-0">
            <SectionHeading
              align="left"
              headingId="mobile-heading"
              eyebrow="On the go"
              title="The Kaam Hub Connect mobile app"
              description="Everything you love about Kaam Hub Connect — optimized for your phone. Post jobs on your commute, reply to clients in seconds, and keep your portfolio in your pocket."
            />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center rounded-full bg-accent/15 px-4 py-1.5 text-sm font-semibold text-accent">
                Coming soon
              </span>
              <span className="text-sm text-muted-foreground">
                iOS & Android
              </span>
            </div>
            <p className="mt-6 text-muted-foreground leading-relaxed">
              We&apos;re putting the finishing touches on native apps so you get
              the same secure, real-time experience you expect from Kaam Hub Connect —
              notifications, chat, and job flows included.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled
                className="inline-flex h-12 cursor-not-allowed items-center justify-center rounded-full border border-dashed border-border bg-muted/50 px-8 text-sm font-semibold text-muted-foreground"
                aria-disabled="true"
              >
                App Store — soon
              </button>
              <button
                type="button"
                disabled
                className="inline-flex h-12 cursor-not-allowed items-center justify-center rounded-full border border-dashed border-border bg-muted/50 px-8 text-sm font-semibold text-muted-foreground"
                aria-disabled="true"
              >
                Google Play — soon
              </button>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              Want updates?{" "}
              <a
                href="mailto:kaleshabox8@gmail.com"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Email us
              </a>{" "}
              — we&apos;ll share launch news.
            </p>
          </div>
          <div className="order-1 flex justify-center lg:order-2 lg:justify-end">
            <div
              className="relative w-full max-w-[290px] sm:max-w-[320px]"
              aria-label="Kaam Hub Connect mobile preview"
            >
              <div className="aspect-[9/19] w-full rounded-[2.8rem] border-[6px] border-foreground/15 bg-slate-900 p-2.5 shadow-2xl shadow-primary/20 ring-1 ring-border">
                {/* Phone screen container */}
                <div className="flex h-full flex-col overflow-hidden rounded-[2.2rem] bg-background text-foreground">
                  {/* Dynamic Island / Speaker */}
                  <div className="mx-auto mt-2 h-4 w-20 rounded-full bg-foreground/20" />

                  {/* App Header */}
                  <div className="mt-3 flex items-center justify-between border-b border-border/60 px-4 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="relative h-6 w-6 rounded-md bg-white p-0.5 shadow-sm ring-1 ring-border">
                        <Image
                          src="/logo.png"
                          alt="App icon"
                          width={24}
                          height={24}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <span className="text-xs font-bold tracking-tight">Kaam Hub</span>
                    </div>
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-foreground">
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                      </svg>
                    </div>
                  </div>

                  {/* App Content */}
                  <div className="space-y-3 p-3 text-left">
                    {/* Search bar */}
                    <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                      <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      <span className="truncate">Search jobs & skills...</span>
                    </div>

                    {/* Chips */}
                    <div className="flex gap-1.5 overflow-hidden text-[10px] font-medium">
                      <span className="rounded-md bg-primary px-2 py-0.5 text-white">All</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">Design</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">Dev</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">Growth</span>
                    </div>

                    {/* Featured Job Card */}
                    <div className="rounded-xl border border-border/80 bg-surface p-2.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Verified Client</span>
                        <span className="text-[10px] font-bold text-primary">₹45,000</span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-foreground line-clamp-1">
                        Full-Stack React Native Specialist
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground line-clamp-2">
                        Seeking skilled pro to refine real-time chat, notifications, and profile workflows.
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex gap-1 text-[9px] text-muted-foreground">
                          <span className="rounded bg-muted px-1.5 py-0.5">Remote</span>
                          <span className="rounded bg-muted px-1.5 py-0.5">Fixed</span>
                        </div>
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Apply
                        </span>
                      </div>
                    </div>

                    {/* Freelancer Card Preview */}
                    <div className="rounded-xl border border-border/80 bg-surface p-2.5 shadow-sm">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                          H
                        </div>
                        <div>
                          <p className="text-[11px] font-bold text-foreground">Harsha</p>
                          <p className="text-[9px] text-muted-foreground">Founder & Lead Engineer</p>
                        </div>
                      </div>
                      <div className="mt-2 flex gap-1">
                        <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[9px] text-accent">5.0 ★</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">28 Reviews</span>
                      </div>
                    </div>
                  </div>

                  {/* App Tab Bar */}
                  <div className="mt-auto border-t border-border/70 bg-surface/50 px-4 py-2">
                    <div className="flex items-center justify-between text-[9px] text-muted-foreground">
                      <div className="flex flex-col items-center text-primary font-semibold">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        <span>Feed</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span>Jobs</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span>Chat</span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span>Profile</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
