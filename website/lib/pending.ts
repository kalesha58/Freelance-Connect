"use client";

/**
 * The email (and reset code) being worked on across the code screens. Kept in this tab's
 * sessionStorage rather than the URL, so emails and codes don't end up in browser history or logs.
 */
export type PendingFlow = "verify-email" | "forgot";
export interface Pending {
  email: string;
  flow: PendingFlow;
  otp?: string;
  next?: string;
}

const KEY = "kh_pending";

export function setPending(p: Pending) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
}

export function getPending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const p = raw ? (JSON.parse(raw) as Pending) : null;
    return p && typeof p.email === "string" && (p.flow === "verify-email" || p.flow === "forgot") ? p : null;
  } catch {
    return null;
  }
}

export function clearPending() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
