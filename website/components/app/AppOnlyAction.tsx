"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { APP_STORE_URL, PLAY_STORE_URL } from "../../lib/site";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "../ui";
import { Icon } from "./icons";

/**
 * A button for something that needs an account (apply, invite, message, like...).
 * Until web sign-in ships, it opens a bottom sheet, shaped like the app's sheets, pointing to the app.
 */
export function AppOnlyAction({
  children,
  action,
  variant = "primary",
  size = "md",
  className,
  ariaLabel,
}: {
  children: ReactNode;
  /** What the visitor tried to do, e.g. "apply for this job". */
  action: string;
  variant?: ButtonVariant | "icon";
  size?: ButtonSize;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const stores = [
    { href: PLAY_STORE_URL, label: "Get it on Google Play" },
    { href: APP_STORE_URL, label: "Download on the App Store" },
  ].filter((s) => s.href);

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => setOpen(true)}
        className={variant === "icon" ? className : buttonClasses(variant, size, className)}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-labelledby="app-only-title"
        className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-md rounded-t-sheet bg-card p-0 text-foreground shadow-floating backdrop:bg-black/40 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-sheet"
      >
        <div className="px-6 pb-8 pt-3">
          <span className="mx-auto block h-1 w-10 rounded-chip bg-border sm:hidden" aria-hidden />
          <div className="mt-4 flex items-start justify-between gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-control bg-primary/10 text-primary">
              <Icon name="smartphone" size={24} />
            </span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-chip p-1 text-muted-foreground hover:bg-muted">
              <Icon name="x" />
            </button>
          </div>
          <h2 id="app-only-title" className="mt-4 text-xl text-foreground">
            Continue in the app
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            To {action}, open Kaam Hub Connect on your phone. It looks and works just like this page. Signing in on the website is coming soon.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            {stores.length ? (
              stores.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary")}>
                  {s.label}
                </a>
              ))
            ) : (
              <p className="rounded-control bg-muted px-4 py-3 text-center text-sm font-semibold text-primary">
                Coming soon to Google Play and the App Store
              </p>
            )}
            <button type="button" onClick={() => setOpen(false)} className={buttonClasses("ghost")}>
              Keep browsing
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
