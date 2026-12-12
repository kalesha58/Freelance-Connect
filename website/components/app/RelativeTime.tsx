"use client";

import { useEffect, useState } from "react";

/** Same wording as the app's formatRelativeTime. */
export function formatRelative(iso: string | undefined, now: number): string {
  if (!iso) return "Recently";
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "Recently";
  const secs = Math.floor((now - ms) / 1000);
  if (secs < 60) return "Just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return absolute(iso);
}

function absolute(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "Recently"
    : d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/**
 * "2h ago". The page is prerendered, so the server prints the date and the browser
 * swaps in the relative time once it loads.
 */
export function RelativeTime({ iso }: { iso?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the current time is only known in the browser
    setNow(Date.now());
  }, []);
  if (!iso) return <>Recently</>;
  return <time dateTime={iso}>{now === null ? absolute(iso) : formatRelative(iso, now)}</time>;
}

/** "New" badge for jobs posted in the last 48 hours (shown once the browser knows the time). */
export function NewBadge({ iso }: { iso?: string }) {
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    const t = iso ? new Date(iso).getTime() : NaN;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the current time is only known in the browser
    setFresh(Number.isFinite(t) && Date.now() - t < 48 * 60 * 60 * 1000);
  }, [iso]);
  if (!fresh) return null;
  return (
    <span className="rounded-xs bg-primary px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-on-button-primary">New</span>
  );
}
