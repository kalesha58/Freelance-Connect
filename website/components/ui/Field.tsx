"use client";

import { useId, useState, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn, fieldGap } from "../../lib/cn";
import { Icon } from "../app/icons";

/** Multi-line version of Input, with an optional "x/min" counter like the app's bio field. */
export function Textarea({
  label,
  error,
  hint,
  className,
  id,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string; hint?: ReactNode }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cn(fieldGap(className), "w-full", className)}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 block text-sm font-semibold text-foreground">
          {label}
        </label>
      ) : null}
      <textarea
        id={inputId}
        aria-invalid={!!error || undefined}
        className={cn(
          "min-h-28 w-full resize-y rounded-control border-[1.5px] bg-muted px-4 py-3 text-base text-foreground caret-primary outline-none transition-colors placeholder:text-muted-foreground",
          error ? "border-destructive" : "border-transparent focus:border-primary focus:bg-card",
        )}
        {...rest}
      />
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

/** Option picker. The app opens a bottom sheet; the web uses the browser's own list. */
export function Select({
  label,
  error,
  placeholder,
  options,
  className,
  id,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string; placeholder: string; options: readonly string[] }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cn(fieldGap(className), "w-full", className)}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 block text-sm font-semibold text-foreground">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={inputId}
          aria-invalid={!!error || undefined}
          className={cn(
            "h-control w-full appearance-none rounded-control border-[1.5px] bg-muted px-4 pr-10 text-base text-foreground outline-none transition-colors",
            error ? "border-destructive" : "border-transparent focus:border-primary focus:bg-card",
            !rest.value && "text-muted-foreground",
          )}
          {...rest}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <Icon name="chevronRight" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-muted-foreground" />
      </div>
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

/** Add-and-remove chips, like the app's services and skills lists. */
export function TagInput({
  label,
  description,
  placeholder,
  values,
  onChange,
  max = 20,
}: {
  label?: string;
  description?: string;
  placeholder: string;
  values: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim().replace(/\s+/g, " ");
    if (!v || values.length >= max) return;
    if (!values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v.slice(0, 60)]);
    setDraft("");
  };
  return (
    <div className="mb-6">
      {label ? <p className="text-base font-bold text-foreground">{label}</p> : null}
      {description ? <p className="mb-3 mt-1 text-sm text-muted-foreground">{description}</p> : null}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-control min-w-0 flex-1 rounded-control border-[1.5px] border-transparent bg-muted px-4 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:bg-card"
        />
        <button type="button" onClick={add} aria-label="Add" className="flex h-control w-control shrink-0 items-center justify-center rounded-control bg-button-primary text-on-button-primary hover:opacity-80">
          <Icon name="plus" />
        </button>
      </div>
      {values.length ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {values.map((v) => (
            <li key={v} className="inline-flex items-center gap-1.5 rounded-chip bg-primary/10 py-1.5 pl-3 pr-2 text-sm font-semibold text-primary">
              {v}
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="rounded-chip p-0.5 hover:bg-primary/15">
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
