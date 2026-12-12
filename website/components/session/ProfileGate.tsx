"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "./SessionProvider";

/**
 * Like the app: a signed-in account that hasn't finished profile setup is taken to /setup first.
 * Pages that need an account send signed-out visitors to /login (the server-side check in proxy.ts
 * only sees the cookie; this also catches an expired session).
 */
export function ProfileGate() {
  const { status, user } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const needsAccount = ["/setup", "/settings", "/profile"].some((p) => pathname === p || pathname.startsWith(`${p}/`));
    if (status === "signed-out" && needsAccount) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (status === "signed-in" && user && user.isProfileComplete !== true && !pathname.startsWith("/setup")) {
      router.replace("/setup");
    }
  }, [status, user, pathname, router]);

  return null;
}
