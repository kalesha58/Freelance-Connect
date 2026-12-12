"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AccountButton } from "../session/AccountMenu";
import { Icon } from "./icons";

const TITLES: Record<string, string> = {
  "/notifications": "Notifications",
  "/messages": "Messages",
  "/my-jobs": "My jobs",
  "/create": "Create",
};

/**
 * Top bar, laid out like the app's MainAppHeader: logo, a rounded search pill, messages,
 * then your photo (opens the account menu) or a Log in button. Searching from Community or Jobs searches jobs; from "Find talent" it searches people.
 */
export function AppHeader() {
  const pathname = usePathname();
  const params = useSearchParams();
  const title = TITLES[pathname];
  const searchPeople = pathname.startsWith("/freelancers");
  const action = searchPeople ? "/freelancers" : "/jobs";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card">
      <div className="flex h-14 items-center gap-2 px-3">
        <Link href="/" className="shrink-0 lg:hidden" aria-label="Kaam Hub Connect home">
          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-chip bg-white ring-1 ring-border">
            <Image src="/logo.png" alt="" width={32} height={32} className="h-7 w-7 object-contain" />
          </span>
        </Link>

        {title ? (
          <h1 className="ml-1 flex-1 truncate font-heading text-[22px] font-extrabold tracking-tight text-foreground">{title}</h1>
        ) : (
          <form action={action} role="search" className="flex h-10 flex-1 items-center gap-2 rounded-chip border border-border bg-muted px-3">
            <Icon name="search" size={16} className="shrink-0 text-muted-foreground" />
            <input
              key={`${action}-${params.get("search") ?? ""}`}
              name="search"
              type="search"
              defaultValue={params.get("search") ?? ""}
              placeholder={searchPeople ? "Search freelancers" : "Search jobs"}
              aria-label={searchPeople ? "Search freelancers" : "Search jobs"}
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </form>
        )}

        <Link
          href="/messages"
          aria-label="Messages"
          className="flex h-9 w-9 items-center justify-center rounded-chip text-foreground hover:bg-muted"
        >
          <Icon name="message" size={22} />
        </Link>
        <AccountButton />
      </div>
    </header>
  );
}
