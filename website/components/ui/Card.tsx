import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

/** Raised surface used for job cards, freelancer cards and list rows in the app. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-card border border-border bg-card p-4 shadow-card", className)} {...rest} />;
}
