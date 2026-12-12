"use client";

import Link from "next/link";
import { roleLabel } from "../../lib/roles";
import { Avatar } from "../app/Avatar";
import { Icon } from "../app/icons";
import { buttonClasses } from "../ui";
import { useSession } from "./SessionProvider";

/** Bottom of the desktop sidebar: your account, or sign-up buttons for visitors. */
export function SideNavAccount() {
  const { status, user } = useSession();
  if (status === "loading") return <div className="mt-auto h-16 animate-pulse rounded-control bg-muted" aria-hidden />;
  if (!user) {
    return (
      <div className="mt-auto rounded-card border border-border bg-card p-4">
        <p className="font-heading text-base font-bold text-foreground">Join Kaam Hub Connect</p>
        <p className="mt-1 text-sm text-muted-foreground">Find work or hire talent. It&apos;s free.</p>
        <Link href="/join" className={buttonClasses("primary", "sm", "mt-3 w-full")}>
          Create account
        </Link>
        <Link href="/login" className={buttonClasses("ghost", "sm", "mt-1 w-full")}>
          Log in
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-auto flex flex-col gap-1">
      <Link href="/settings" className="flex items-center gap-3 rounded-control px-3 py-2.5 text-base font-semibold text-foreground hover:bg-muted">
        <Icon name="settings" size={22} />
        Settings
      </Link>
      <Link href={`/u/${user._id}`} className="flex items-center gap-3 rounded-control p-2 hover:bg-muted">
        <Avatar src={user.avatar || user.profilePic} name={user.name} size={40} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{roleLabel(user.role)}</span>
        </span>
      </Link>
    </div>
  );
}
