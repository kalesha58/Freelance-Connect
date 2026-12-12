"use client";

import { usePathname } from "next/navigation";
import { buttonClasses, Sheet } from "../ui";
import { Icon } from "./icons";

/** Shown when a visitor tries something that needs an account (like, comment, reply). */
export function SignInSheet({ open, onClose, action }: { open: boolean; onClose: () => void; action: string }) {
  const pathname = usePathname();
  const next = encodeURIComponent(pathname || "/community");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Log in to ${action}`}
      icon={
        <span className="flex h-12 w-12 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Icon name="user" size={24} />
        </span>
      }
    >
      <p className="text-sm text-muted-foreground">It&apos;s free, and the same account works in the Kaam Hub Connect app.</p>
      <div className="mt-6 flex flex-col gap-2">
        <a href={`/login?next=${next}`} className={buttonClasses("primary")}>
          Log in
        </a>
        <a href="/join" className={buttonClasses("outline")}>
          Create account
        </a>
      </div>
    </Sheet>
  );
}
