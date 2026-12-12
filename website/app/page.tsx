import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "../components/app/Avatar";
import { Icon, type IconName } from "../components/app/icons";
import { RelativeTime } from "../components/app/RelativeTime";
import { HomeNavActions } from "../components/home/HomeNavActions";
import { PhonePreview, PhoneSkeleton } from "../components/home/PhonePreview";
import { buttonClasses } from "../components/ui";
import { getPosts } from "../lib/api";
import { roleLabel } from "../lib/roles";
import { APP_STORE_URL, PLAY_STORE_URL, PRIVACY_URL, TERMS_URL } from "../lib/site";

/**
 * Home page. The hero shows the app's real Jobs screen with live jobs, so visitors
 * see exactly what they'll use, on the web or in the app, before they sign up.
 */

const FREELANCER: { icon: IconName; title: string; body: string }[] = [
  { icon: "search", title: "Find work that fits", body: "Browse jobs by skill, budget and location, or work remotely." },
  { icon: "user", title: "Show what you do", body: "Your profile holds your services, rates, portfolio and resume." },
  { icon: "star", title: "Grow with reviews", body: "Every finished job adds a rating clients can see." },
];

const HIRING: { icon: IconName; title: string; body: string }[] = [
  { icon: "edit", title: "Post a job in minutes", body: "Describe the work, set a budget in ₹, and choose a deadline." },
  { icon: "users", title: "Compare applicants", body: "See offers, profiles and past reviews side by side." },
  { icon: "checkCircle", title: "Hire and track", body: "Shortlist, hire and mark work complete in one place." },
];

const STEPS = [
  { title: "Create your account", body: "Sign up free as a freelancer or a hiring partner. We email you a code to confirm it's you." },
  { title: "Set up your profile", body: "Add your skills and rates, or your company details. It takes about five minutes." },
  { title: "Apply or post a job", body: "Freelancers send offers. Hiring partners review applicants and hire." },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      {/* Blue band, like the app's header, carrying the nav and hero */}
      <div className="relative bg-header-background text-white">
        {/* Soft purple glow, clipped to the band; the phone itself may hang below the band */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-purple-accent/30 blur-3xl" />
        </div>
        <nav className="relative mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-control bg-white">
              <Image src="/logo.png" alt="" width={32} height={32} className="h-7 w-7 object-contain" priority />
            </span>
            <span className="hidden font-heading text-base font-bold sm:inline">Kaam Hub Connect</span>
          </Link>
          <div className="hidden flex-1 items-center gap-1 text-sm font-semibold text-white/85 md:flex">
            <Link href="/jobs" className="rounded-control px-3 py-2 hover:bg-white/10 hover:text-white">
              Jobs
            </Link>
            <Link href="/freelancers" className="rounded-control px-3 py-2 hover:bg-white/10 hover:text-white">
              Find talent
            </Link>
            <Link href="/community" className="rounded-control px-3 py-2 hover:bg-white/10 hover:text-white">
              Community
            </Link>
          </div>
          <div className="ml-auto">
            <HomeNavActions />
          </div>
        </nav>

        <section className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pb-0 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div className="pb-4 lg:pb-24">
            <h1 className="max-w-[13ch] text-[44px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-[68px]">
              Skilled work, found and hired here.
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-white/85">
              Freelancers find jobs and get paid for what they&apos;re good at. Businesses post work and hire people they can trust. Same account on the website and the app.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup?role=freelancer" className="inline-flex h-control items-center justify-center gap-2 rounded-control bg-white px-6 text-base font-semibold text-header-background hover:opacity-90">
                <Icon name="laptop" size={18} /> Find work
              </Link>
              <Link href="/signup?role=hiring" className="inline-flex h-control items-center justify-center gap-2 rounded-control border border-white/40 px-6 text-base font-semibold text-white hover:bg-white/10">
                <Icon name="briefcase" size={18} /> Hire talent
              </Link>
            </div>
            <p className="mt-5 text-sm text-white/70">
              Just looking?{" "}
              <Link href="/jobs" className="font-semibold text-white underline underline-offset-4">
                Browse jobs without an account
              </Link>
            </p>
          </div>

          {/* The phone sits on the band and spills into the page below */}
          <div className="relative -mb-24 lg:-mb-32">
            <Suspense fallback={<PhoneSkeleton />}>
              <PhonePreview />
            </Suspense>
          </div>
        </section>
      </div>

      <main className="mx-auto w-full max-w-6xl px-5 pt-36 lg:pt-44">
        {/* Both sides of the marketplace */}
        <section aria-labelledby="sides" className="grid overflow-hidden rounded-sheet border border-border bg-card md:grid-cols-2">
          <h2 id="sides" className="sr-only">
            For freelancers and hiring partners
          </h2>
          <Side tone="primary" title="For freelancers" cta="Join as a freelancer" href="/signup?role=freelancer" items={FREELANCER} />
          <Side tone="purple" title="For hiring partners" cta="Join as a hiring partner" href="/signup?role=hiring" items={HIRING} />
        </section>

        {/* A real sequence, so the steps are numbered */}
        <section aria-labelledby="how" className="py-20">
          <h2 id="how" className="max-w-[20ch] text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            From sign-up to your first job
          </h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative border-t-2 border-border pt-6">
                <span className="absolute -top-[2px] left-0 h-[2px] w-12 bg-primary" aria-hidden />
                <span className="font-heading text-5xl font-extrabold text-primary/25">{i + 1}</span>
                <h3 className="mt-2 font-sans text-lg font-bold text-foreground">{s.title}</h3>
                <p className="mt-2 max-w-[38ch] text-[15px] leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <Suspense fallback={null}>
          <CommunityStrip />
        </Suspense>

        {/* Closing call to action */}
        <section className="my-20 flex flex-col items-start gap-6 rounded-sheet bg-header-background px-6 py-10 text-white sm:px-10 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Ready when you are</h2>
            <p className="mt-2 max-w-[48ch] text-white/80">Free to join. Use the website now, and the app when it&apos;s on your phone.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/join" className="inline-flex h-control items-center rounded-control bg-white px-6 font-semibold text-header-background hover:opacity-90">
              Create free account
            </Link>
            {PLAY_STORE_URL ? (
              <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex h-control items-center rounded-control border border-white/40 px-6 font-semibold hover:bg-white/10">
                Google Play
              </a>
            ) : null}
            {APP_STORE_URL ? (
              <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex h-control items-center rounded-control border border-white/40 px-6 font-semibold hover:bg-white/10">
                App Store
              </a>
            ) : null}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2 font-heading font-bold text-foreground">
            <Image src="/logo.png" alt="" width={24} height={24} className="h-6 w-6 object-contain" />
            Kaam Hub Connect
          </span>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/jobs" className="hover:text-foreground">
              Jobs
            </Link>
            <Link href="/freelancers" className="hover:text-foreground">
              Find talent
            </Link>
            <Link href="/community" className="hover:text-foreground">
              Community
            </Link>
            <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
              Terms
            </a>
            <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
              Privacy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Side({ tone, title, cta, href, items }: { tone: "primary" | "purple"; title: string; cta: string; href: string; items: { icon: IconName; title: string; body: string }[] }) {
  const accent = tone === "primary" ? "bg-primary/10 text-primary" : "bg-purple-accent/12 text-purple-accent";
  return (
    <div className={tone === "purple" ? "border-t border-border p-6 sm:p-8 md:border-l md:border-t-0" : "p-6 sm:p-8"}>
      <h3 className="text-2xl font-extrabold tracking-tight text-foreground">{title}</h3>
      <ul className="mt-6 space-y-5">
        {items.map((it) => (
          <li key={it.title} className="flex gap-4">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control ${accent}`}>
              <Icon name={it.icon} size={20} />
            </span>
            <span>
              <span className="block font-semibold text-foreground">{it.title}</span>
              <span className="mt-0.5 block text-[15px] text-muted-foreground">{it.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link href={href} className={buttonClasses(tone === "primary" ? "primary" : "outline", "md", "mt-8 w-full sm:w-auto")}>
        {cta}
      </Link>
    </div>
  );
}

/** Latest posts from the Community feed, to show the place is active. Hidden when there are none. */
async function CommunityStrip() {
  const posts = ((await getPosts()) ?? []).filter((p) => p.caption).slice(0, 3);
  if (!posts.length) return null;
  return (
    <section aria-labelledby="community" className="border-t border-border pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="community" className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          What people are sharing
        </h2>
        <Link href="/community" className="text-sm font-semibold text-primary hover:underline">
          Open the community
        </Link>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {posts.map((p) => (
          <Link key={p._id} href="/community" className="flex flex-col rounded-card border border-border bg-card p-5 hover:border-primary/40">
            <span className="flex items-center gap-3">
              <Avatar src={p.userAvatar} name={p.userName} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-foreground">{p.userName}</span>
                <span className="block text-xs text-muted-foreground">
                  {roleLabel(p.userRole)}, <RelativeTime iso={p.createdAt} />
                </span>
              </span>
            </span>
            <p className="mt-4 line-clamp-4 text-[15px] leading-relaxed text-foreground">{p.caption}</p>
            <span className="mt-auto flex gap-4 pt-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Icon name="heart" size={14} /> {p.likes?.length ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon name="comment" size={14} /> {p.commentsCount ?? p.comments?.length ?? 0}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
