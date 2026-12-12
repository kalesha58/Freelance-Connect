"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client-api";
import { USERNAME_REGEX } from "../../lib/validation";

export type UsernameState = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

/** Live "username available?" check, like the app's profile setup (GET /users/username-available). */
export function useUsernameCheck(username: string, current?: string) {
  const [result, setResult] = useState<{ name: string; state: UsernameState }>({ name: "", state: "idle" });
  const trimmed = username.trim();
  const unchanged = !!current && trimmed.toLowerCase() === current.toLowerCase();

  useEffect(() => {
    if (!trimmed || unchanged) return;
    if (!USERNAME_REGEX.test(trimmed)) return;
    let live = true;
    const t = setTimeout(() => {
      api<{ available: boolean }>(`users/username-available?username=${encodeURIComponent(trimmed)}`)
        .then((r) => live && setResult({ name: trimmed, state: r.available ? "available" : "taken" }))
        .catch(() => live && setResult({ name: trimmed, state: "error" }));
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [trimmed, unchanged]);

  // A result only counts for the name it was checked for; until then it's "checking".
  const checked = result.name === trimmed ? result.state : "checking";
  const effective: UsernameState = !trimmed ? "idle" : unchanged ? "available" : !USERNAME_REGEX.test(trimmed) ? "invalid" : checked;
  const message =
    effective === "invalid"
      ? "3–20 letters, numbers or underscores."
      : effective === "checking"
        ? "Checking…"
        : effective === "available"
          ? unchanged
            ? "This is your current username."
            : "Username is available."
          : effective === "taken"
            ? "Username is already taken."
            : effective === "error"
              ? "Couldn't check the username. Try again."
              : "";
  return { state: effective, message };
}
