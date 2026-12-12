import Link from "next/link";
import { Icon } from "./icons";

/** Back arrow + title, like the app's stack screen headers. */
export function ScreenBar({ title, backHref }: { title: string; backHref: string }) {
  return (
    <div data-screen-bar className="flex h-12 items-center gap-2 border-b border-border bg-card px-2 lg:rounded-t-card lg:border lg:border-b-0">
      <Link href={backHref} aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-chip text-foreground hover:bg-muted">
        <Icon name="arrowLeft" />
      </Link>
      <h1 className="truncate font-heading text-lg font-bold text-foreground">{title}</h1>
    </div>
  );
}

/** White section with a bold title, like the app's detail cards. */
export function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-border bg-card px-4 py-4 lg:border-x">
      {title ? <h2 className="mb-2.5 font-sans text-base font-bold text-foreground">{title}</h2> : null}
      {children}
    </section>
  );
}
