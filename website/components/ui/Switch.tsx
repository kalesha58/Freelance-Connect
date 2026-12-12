"use client";

import { cn } from "../../lib/cn";

/** On/off toggle, like the app's Switch. */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-chip transition-colors disabled:opacity-50", checked ? "bg-primary" : "bg-border")}
    >
      <span className={cn("absolute top-0.5 h-6 w-6 rounded-chip bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}
