import type { ReactNode } from "react";
import { buttonClasses } from "../ui";
import { Icon, type IconName } from "./icons";

/** Empty / error states, in the app's style. */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-chip bg-muted text-muted-foreground">
        <Icon name={icon} size={26} />
      </span>
      <h2 className="mt-4 text-lg text-foreground">{title}</h2>
      {body ? <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function LoadError() {
  return (
    <EmptyState
      icon="x"
      title="Can't reach the server"
      body="Check your connection and try again."
      action={
        // A plain link to the current URL reloads the page and fetches again.
        <a href="" className={buttonClasses("outline", "sm")}>
          Try again
        </a>
      }
    />
  );
}

/** Grey placeholder rows while a list loads (app: SkeletonLoader). */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-3 border-b border-border bg-card px-4 py-4">
          <span className="h-12 w-12 shrink-0 animate-pulse rounded-control bg-muted" />
          <div className="flex-1 space-y-2">
            <span className="block h-4 w-3/4 animate-pulse rounded-xs bg-muted" />
            <span className="block h-3 w-1/2 animate-pulse rounded-xs bg-muted" />
            <span className="block h-3 w-2/3 animate-pulse rounded-xs bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
