"use client";

import Link from "next/link";
import { AccountButton } from "../session/AccountMenu";
import { useSession } from "../session/SessionProvider";

/** Right side of the home page bar: sign-up buttons for visitors, the app and your photo once signed in. */
export function HomeNavActions() {
  const { status } = useSession();
  if (status === "signed-in") {
    return (
      <div className="flex items-center gap-3">
        <Link href="/community" className="hidden h-10 items-center rounded-control bg-white px-4 text-sm font-semibold text-header-background hover:opacity-90 sm:flex">
          Open Kaam Hub Connect
        </Link>
        <AccountButton />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Link href="/login" className="flex h-10 items-center rounded-control px-3 text-sm font-semibold text-white hover:bg-white/10">
        Log in
      </Link>
      <Link href="/join" className="flex h-10 items-center rounded-control bg-white px-4 text-sm font-semibold text-header-background hover:opacity-90">
        Sign up
      </Link>
    </div>
  );
}
