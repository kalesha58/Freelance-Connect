"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn, fieldGap } from "../../lib/cn";

/** Web version of the app's Input (client/src/components/Input.tsx). */
interface IInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  error?: string;
  hint?: string;
  isPassword?: boolean;
  leftIcon?: ReactNode;
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {open ? (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      )}
    </svg>
  );
}

export function Input({ label, error, hint, isPassword, leftIcon, className, id, type, ...rest }: IInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const [visible, setVisible] = useState(false);
  const hasError = !!error;

  return (
    <div className={cn(fieldGap(className), "w-full", className)}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 block text-sm font-semibold text-foreground">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          "flex h-control items-center rounded-control border-[1.5px] px-4 transition-colors",
          hasError
            ? "border-destructive bg-muted"
            : "border-transparent bg-muted focus-within:border-primary focus-within:bg-card",
        )}
      >
        {leftIcon ? <span className="mr-2 text-muted-foreground">{leftIcon}</span> : null}
        <input
          id={inputId}
          type={isPassword ? (visible ? "text" : "password") : type}
          aria-invalid={hasError || undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground caret-primary outline-none placeholder:text-muted-foreground"
          {...rest}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="text-muted-foreground"
            aria-label={visible ? "Hide password" : "Show password"}
          >
            <EyeIcon open={visible} />
          </button>
        ) : null}
      </div>
      {hasError ? (
        <p id={messageId} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
