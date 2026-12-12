"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { roleLabel } from "../../lib/roles";
import { Avatar } from "../app/Avatar";
import { Icon, type IconName } from "../app/icons";
import { useSession } from "./SessionProvider";

/**
 * Signed in: your photo opens a side menu, like tapping the avatar in the app (SideMenuDrawer).
 * Signed out: a Log in button.
 */
export function AccountButton() {
  const { status, user } = useSession();
  const [open, setOpen] = useState(false);

  if (status === "loading") return <span className="h-9 w-9 shrink-0 animate-pulse rounded-chip bg-muted" aria-hidden />;
  if (!user) {
    return (
      <Link href="/login" className="flex h-9 shrink-0 items-center rounded-chip bg-button-primary px-4 text-sm font-semibold text-on-button-primary hover:opacity-80">
        Log in
      </Link>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open account menu" className="shrink-0 rounded-chip">
        <Avatar src={user.avatar || user.profilePic} name={user.name} size={36} className="ring-1 ring-border" />
      </button>
      <AccountDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function AccountDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { user, signOut } = useSession();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  if (!user) return null;
  const items: { href: string; label: string; icon: IconName }[] = [
    { href: `/u/${user._id}`, label: "View profile", icon: "user" },
    { href: "/profile/edit", label: "Edit profile", icon: "edit" },
    { href: "/my-jobs", label: "My jobs", icon: "folder" },
    { href: "/settings/security", label: "Security", icon: "shield" },
    { href: "/settings", label: "Settings", icon: "settings" },
  ];

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-label="Account menu"
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-[84%] max-w-xs bg-card p-0 text-foreground shadow-floating backdrop:bg-black/40"
    >
      <div className="flex h-full flex-col">
        <div className="bg-header-background px-5 pb-6 pt-8 text-white">
          <Avatar src={user.avatar || user.profilePic} name={user.name} size={64} className="ring-2 ring-white/60" />
          <p className="mt-3 truncate font-heading text-xl font-bold">{user.name}</p>
          <p className="truncate text-sm text-white/80">{user.username ? `@${user.username} · ` : ""}{roleLabel(user.role)}</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {items.map((i) => (
            <Link key={i.href} href={i.href} onClick={onClose} className="flex h-12 items-center gap-4 px-5 text-base text-foreground hover:bg-muted">
              <Icon name={i.icon} size={20} className="text-muted-foreground" />
              {i.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={async () => {
            onClose();
            await signOut();
            router.replace("/login");
          }}
          className="flex h-14 items-center gap-4 border-t border-border px-5 text-left text-base font-semibold text-destructive hover:bg-muted"
        >
          <Icon name="logOut" size={20} />
          Log out
        </button>
      </div>
    </dialog>
  );
}
