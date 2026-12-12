"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "../app/icons";

/** Bottom sheet on phones, centred dialog on wide screens: the web version of the app's modal sheets. */
export function Sheet({ open, onClose, title, children, icon }: { open: boolean; onClose: () => void; title: string; children: ReactNode; icon?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-md rounded-t-sheet bg-card p-0 text-foreground shadow-floating backdrop:bg-black/40 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-sheet"
    >
      {open ? (
        <div className="px-6 pb-8 pt-3">
          <span className="mx-auto block h-1 w-10 rounded-chip bg-border sm:hidden" aria-hidden />
          <div className="mt-4 flex items-start justify-between gap-4">
            {icon ?? <span />}
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-chip p-1 text-muted-foreground hover:bg-muted">
              <Icon name="x" />
            </button>
          </div>
          <h2 id={titleId} className="mt-3 text-xl text-foreground">
            {title}
          </h2>
          <div className="mt-2">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}
