import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface ITabBarItem {
  href: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

/**
 * Floating pill tab bar, the same shape as the app's Android/web bottom tabs (MainNavigator).
 * Meant for phone-width layouts; wider screens will use a sidebar.
 */
export function TabBar({ items, activeHref, className }: { items: ITabBarItem[]; activeHref: string; className?: string }) {
  return (
    <nav
      aria-label="Main"
      className={cn(
        "flex h-tab-bar items-stretch rounded-chip border border-border bg-card px-1.5 py-1.5 shadow-floating",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <span className={cn("flex h-7 w-11 items-center justify-center rounded-chip", active && "bg-primary/10")}>
              {item.icon}
            </span>
            {item.label}
            {item.badge ? (
              <span className="absolute right-[18%] top-0 flex h-4 min-w-4 items-center justify-center rounded-chip bg-destructive px-1 text-[9px] font-bold text-white">
                {item.badge > 99 ? "99+" : item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
