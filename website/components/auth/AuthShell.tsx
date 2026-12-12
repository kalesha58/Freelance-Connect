import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "../app/icons";

/**
 * Frame for the sign-in screens. On phones it is shaped like the app's auth screens: a blue header band
 * (step, title, subtitle) with a rounded panel underneath. From tablet width it becomes a centred card,
 * and on desktop a split screen: brand panel on the left, the form on the right.
 * `wide` (profile setup) keeps the centred card at every width, since those forms are long.
 */
export function AuthShell({
  title,
  subtitle,
  step,
  backHref,
  children,
  showLogo = false,
  wide = false,
}: {
  title: string;
  subtitle?: ReactNode;
  step?: string;
  backHref?: string;
  children: ReactNode;
  showLogo?: boolean;
  /** Wider card for longer forms (profile setup). */
  wide?: boolean;
}) {
  const split = !wide;
  return (
    <div className={`min-h-dvh bg-header-background sm:bg-background ${split ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
      {split ? <BrandPanel /> : null}
      <div className={`flex min-h-dvh flex-col sm:items-center sm:justify-center sm:px-4 sm:py-10 ${split ? "lg:px-12" : ""}`}>
        <div
          className={`flex flex-1 flex-col sm:w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-md"} sm:flex-none sm:overflow-hidden sm:rounded-sheet sm:shadow-floating ${
            split ? "lg:max-w-[400px] lg:overflow-visible lg:rounded-none lg:shadow-none" : ""
          }`}
        >
          <header className={`bg-header-background px-6 pb-10 pt-4 text-white ${split ? "lg:bg-transparent lg:px-0 lg:pb-8 lg:pt-0 lg:text-foreground" : ""}`}>
            <div className={`flex h-10 items-center justify-between ${split && !backHref ? "lg:hidden" : ""}`}>
              {backHref ? (
                <Link
                  href={backHref}
                  aria-label="Back"
                  className={`-ml-2 flex h-10 w-10 items-center justify-center rounded-chip hover:bg-white/10 ${split ? "lg:-ml-2.5 lg:hover:bg-muted" : ""}`}
                >
                  <Icon name="arrowLeft" size={22} />
                </Link>
              ) : (
                <span />
              )}
              <Link href="/" className={`text-sm font-semibold text-white/80 hover:text-white ${split ? "lg:hidden" : ""}`}>
                Kaam Hub Connect
              </Link>
            </div>
            {showLogo ? (
              <span className={`mx-auto mt-2 flex h-20 w-20 items-center justify-center overflow-hidden rounded-card bg-white ${split ? "lg:hidden" : ""}`}>
                <Image src="/logo.png" alt="" width={72} height={72} className="h-16 w-16 object-contain" priority />
              </span>
            ) : null}
            <div className={showLogo ? `mt-4 text-center ${split ? "lg:mt-0 lg:text-left" : ""}` : `mt-3 ${split ? "lg:mt-4" : ""}`}>
              {step ? <p className={`text-xs font-semibold uppercase tracking-wider text-white/70 ${split ? "lg:text-primary" : ""}`}>{step}</p> : null}
              <h1 className={`mt-1 text-[28px] font-extrabold leading-tight tracking-tight ${split ? "lg:text-[34px]" : ""}`}>{title}</h1>
              {subtitle ? <p className={`mt-2 text-sm text-white/80 ${split ? "lg:text-[15px] lg:text-muted-foreground" : ""}`}>{subtitle}</p> : null}
            </div>
          </header>
          <div className={`-mt-6 flex-1 rounded-t-[30px] bg-card px-6 pb-10 pt-8 text-foreground ${split ? "lg:mt-0 lg:flex-none lg:rounded-none lg:bg-transparent lg:p-0" : ""}`}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Desktop-only left half: the brand, the promise, and a glimpse of the app's own cards. */
function BrandPanel() {
  return (
    <aside className="relative hidden h-dvh overflow-hidden bg-header-background text-white lg:sticky lg:top-0 lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -right-32 h-[560px] w-[560px] rounded-full bg-purple-accent/35 blur-3xl" />

      <Link href="/" className="relative flex w-fit items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-control bg-white">
          <Image src="/logo.png" alt="" width={40} height={40} className="h-9 w-9 object-contain" priority />
        </span>
        <span className="font-heading text-lg font-bold">Kaam Hub Connect</span>
      </Link>

      <div className="relative">
        <p className="max-w-[12ch] font-heading text-5xl font-extrabold leading-[1.04] tracking-tight xl:text-6xl">Skilled work, found and hired here.</p>

        {/* Two cards in the app's own style, as a preview of what's inside */}
        <div aria-hidden className="mt-12 max-w-sm space-y-3">
          <div className="rounded-card bg-card p-4 text-foreground shadow-floating">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-primary-light font-heading text-lg font-bold text-primary">A</span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-snug">React Native developer for a booking app</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">Acme Studio, Remote</p>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-md bg-success/10 px-2 py-1 text-success">₹1,200/hr</span>
                  <span className="rounded-md bg-muted px-2 py-1 text-muted-foreground">4 weeks</span>
                </div>
              </div>
            </div>
          </div>
          <div className="ml-10 flex items-center gap-3 rounded-card bg-card px-4 py-3 text-foreground shadow-floating">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-chip bg-success/12 text-success">
              <Icon name="check" size={18} />
            </span>
            <p className="text-sm">
              <span className="font-bold">Priya</span> accepted your offer
            </p>
          </div>
        </div>
      </div>

      <p className="relative max-w-[42ch] text-sm text-white/70">One account for the website and the Kaam Hub Connect app. Log in on either and pick up where you left off.</p>
    </aside>
  );
}

/** Inline message box used instead of the app's alert pop-ups. */
export function FormAlert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const tones = {
    error: "border-destructive/30 bg-destructive/8 text-destructive",
    success: "border-success/30 bg-success/10 text-success",
    info: "border-primary/25 bg-primary/8 text-primary",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mb-5 rounded-control border px-4 py-3 text-sm font-medium ${tones[tone]}`}>
      {children}
    </div>
  );
}
