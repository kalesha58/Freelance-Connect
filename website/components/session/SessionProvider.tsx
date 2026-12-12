"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../../lib/client-api";
import type { Me } from "../../lib/types";
import { applyTheme, THEME_STORAGE_KEY, type ThemeMode } from "./theme";

type Status = "loading" | "signed-in" | "signed-out";

interface SessionValue {
  status: Status;
  user: Me | null;
  /** Reloads the signed-in user from the server (after login, profile edits...). */
  refresh: () => Promise<Me | null>;
  setUser: (user: Me) => void;
  signOut: () => Promise<void>;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

/** Web version of the app's AppContext (user) and ThemeContext (theme mode). */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUserState] = useState<Me | null>(null);
  const [theme, setThemeState] = useState<ThemeMode>("system");

  const refresh = useCallback(async () => {
    try {
      const me = await api<Me | { signedIn: false }>("auth/me");
      if (!("_id" in me)) throw new Error("signed out");
      setUserState(me);
      setStatus("signed-in");
      return me;
    } catch {
      setUserState(null);
      setStatus("signed-out");
      return null;
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the session once on start
    void refresh();
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") setThemeState(saved);
    } catch {}
  }, [refresh]);

  const setUser = useCallback((u: Me) => {
    setUserState(u);
    setStatus("signed-in");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("auth/logout", { method: "POST" });
    } finally {
      setUserState(null);
      setStatus("signed-out");
    }
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    applyTheme(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({ status, user, refresh, setUser, signOut, theme, setTheme }),
    [status, user, refresh, setUser, signOut, theme, setTheme],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
