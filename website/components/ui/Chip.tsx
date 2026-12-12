import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

/** Filter chip, as in the app's jobs filter row (JobsFilterChips). */
interface IChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  /** Small count bubble, e.g. number of active filters. */
  badge?: number;
  icon?: ReactNode;
  children: ReactNode;
}

export function Chip({ active = false, badge = 0, icon, className, children, type = "button", ...rest }: IChipProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(
        "relative inline-flex h-chip shrink-0 items-center gap-1 rounded-chip border px-3.5 text-sm font-semibold transition-opacity hover:opacity-80",
        active ? "border-primary bg-primary text-on-button-primary" : "border-border bg-card text-foreground",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {badge > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-chip bg-primary px-1 text-[10px] font-bold text-white">
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}
    </button>
  );
}
