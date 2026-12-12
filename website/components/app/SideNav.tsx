"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "../../lib/cn";
import { SideNavAccount } from "../session/SideNavAccount";
import { Icon } from "./icons";
import { MAIN_TABS, activeTab } from "./nav";

/** Desktop navigation: the app's bottom tabs, as a left sidebar. */
export function SideNav() {
  return <SideNavView pathname={usePathname()} />;
}

/** Same nav without reading the URL; also used as the loading fallback (no tab highlighted). */
export function SideNavView({ pathname }: { pathname: string }) {
  const active = activeTab(pathname);
  const items = [...MAIN_TABS, { href: "/messages", label: "Messages", icon: "message" as const, match: ["/messages"] }];

  return (
    <nav aria-label="Main" className="sticky top-0 flex h-dvh flex-col gap-1 px-3 py-4">
      <Link href="/" className="mb-4 flex items-center gap-2.5 px-3 py-2">
        <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-control bg-white ring-1 ring-border">
          <Image src="/logo.png" alt="" width={32} height={32} className="h-7 w-7 object-contain" />
        </span>
        <span className="whitespace-nowrap font-heading text-base font-bold text-foreground">Kaam Hub Connect</span>
      </Link>
      {items.map((item) => {
        const isActive = item.href === active || (item.href === "/messages" && pathname === "/messages");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-control px-3 py-2.5 text-base font-semibold transition-colors",
              isActive ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted",
            )}
          >
            <Icon name={item.icon} size={22} />
            {item.label}
          </Link>
        );
      })}
      <SideNavAccount />
    </nav>
  );
}
