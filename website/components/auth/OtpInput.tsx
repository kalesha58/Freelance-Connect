"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "../../lib/cn";

/** Six code boxes like the app's OTPInput: typing moves forward, Backspace moves back, pasting fills all six. */
export function OtpInput({
  value,
  onChange,
  error,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  error?: boolean;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const setAt = (i: number, digit: string) => {
    const next = [...value];
    next[i] = digit;
    onChange(next);
  };

  const onInput = (i: number, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return setAt(i, "");
    if (digits.length > 1) return fill(digits, i);
    setAt(i, digits);
    if (i < 5) refs.current[i + 1]?.focus();
  };

  const fill = (digits: string, start = 0) => {
    const next = [...value];
    for (let k = 0; k < digits.length && start + k < 6; k++) next[start + k] = digits[k];
    onChange(next);
    refs.current[Math.min(start + digits.length, 5)]?.focus();
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !value[i] && i > 0) {
      setAt(i - 1, "");
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    e.preventDefault();
    fill(digits, 0);
  };

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {value.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          onChange={(e) => onInput(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={6}
          disabled={disabled}
          autoFocus={i === 0}
          aria-label={`Digit ${i + 1}`}
          className={cn(
            "h-14 w-full min-w-0 rounded-control border-[1.5px] bg-muted text-center font-heading text-2xl font-bold text-foreground caret-primary outline-none transition-colors focus:bg-card",
            error ? "border-destructive" : d ? "border-primary" : "border-transparent focus:border-primary",
          )}
        />
      ))}
    </div>
  );
}
