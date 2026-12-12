import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

/** Same variants as the app's Button (client/src/components/Button.tsx). */
export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
export type ButtonSize = "md" | "sm" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 font-semibold transition-opacity hover:opacity-80 disabled:pointer-events-none disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-button-primary text-on-button-primary",
  secondary: "bg-muted text-foreground",
  outline: "border border-border bg-transparent text-primary",
  ghost: "bg-transparent text-primary",
  destructive: "border border-destructive/25 bg-destructive/8 text-destructive",
};

const sizes: Record<ButtonSize, string> = {
  md: "h-control rounded-control px-6 text-base",
  sm: "h-chip rounded-control px-4 text-sm",
  /** Square button for a single icon (same height as md). */
  icon: "h-control w-control shrink-0 rounded-control",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

interface IButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Renders a link styled as a button. */
  href?: string;
  children: ReactNode;
}

function Spinner() {
  return (
    <span
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden
    />
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  href,
  className,
  disabled,
  children,
  type = "button",
  ...rest
}: IButtonProps) {
  const classes = buttonClasses(variant, size, className);
  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading} {...rest}>
      {loading ? <Spinner /> : children}
    </button>
  );
}
