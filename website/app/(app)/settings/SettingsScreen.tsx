"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppOnlyAction } from "../../../components/app/AppOnlyAction";
import { Icon } from "../../../components/app/icons";
import { FormAlert } from "../../../components/auth/AuthShell";
import { SettingRow, SettingSection } from "../../../components/settings/SettingRow";
import { useSession } from "../../../components/session/SessionProvider";
import type { ThemeMode } from "../../../components/session/theme";
import { Button, Input, Sheet, Switch } from "../../../components/ui";
import { api, errorMessage } from "../../../lib/client-api";
import { cn } from "../../../lib/cn";
import { setPending } from "../../../lib/pending";
import { TERMS_URL } from "../../../lib/site";

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Use device setting" },
];

type Prefs = { jobAlerts: boolean; messages: boolean; activity: boolean };

/** Web version of the app's SettingsScreen: same sections, rows and order. */
export function SettingsScreen() {
  const router = useRouter();
  const { user, status, theme, setTheme, signOut, setUser } = useSession();
  const [themeOpen, setThemeOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [prefsError, setPrefsError] = useState("");
  const saved = useRef<Prefs | null>(null);

  useEffect(() => {
    if (!user || saved.current) return;
    const p = { jobAlerts: user.notificationPrefs?.jobAlerts ?? true, messages: user.notificationPrefs?.messages ?? true, activity: user.notificationPrefs?.activity ?? true };
    saved.current = p;
    setPrefs(p);
  }, [user]);

  async function changePref(key: keyof Prefs, value: boolean) {
    if (!prefs) return;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setPrefsError("");
    try {
      const updated = await api<Record<string, unknown>>("profile", { method: "PUT", body: { notificationPrefs: next } });
      saved.current = next;
      if (user) setUser({ ...user, ...(updated as object), notificationPrefs: next });
    } catch (e) {
      setPrefs(saved.current);
      setPrefsError(errorMessage(e, "Couldn't save your notification settings."));
    }
  }

  if (status !== "signed-in" || !user) {
    return (
      <div className="flex justify-center py-16">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading" />
      </div>
    );
  }

  const themeLabel = THEMES.find((t) => t.id === theme)?.label ?? "Use device setting";

  return (
    <div className="pb-10 pt-4 lg:pt-6">
      {user.emailVerified === false ? (
        <div className="mx-4 mb-6 flex items-start gap-3 rounded-card border border-warning/40 bg-warning/10 p-4 lg:mx-0">
          <Icon name="mail" className="mt-0.5 text-warning" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">Verify your email</p>
            <p className="mt-0.5 text-sm text-muted-foreground">Confirm {user.email} to keep your account secure.</p>
          </div>
          <Button
            size="sm"
            onClick={async () => {
              try {
                await api("auth/send-verification", { method: "POST" });
              } catch {
                // A code may already be on its way (60s cooldown): the code screen offers Resend.
              }
              setPending({ email: user.email, flow: "verify-email", next: "/settings" });
              router.push("/verify");
            }}
          >
            Verify
          </Button>
        </div>
      ) : null}

      <SettingSection title="Your account">
        <SettingRow icon="user" label="Edit profile" href="/profile/edit" />
        <SettingRow icon="sliders" label="Profile setup" href="/setup?from=settings" />
        <SettingRow icon="shield" label="Password and security" href="/settings/security" />
        <SettingRow icon="star" label="Reviews" href={`/u/${user._id}`} />
      </SettingSection>

      <SettingSection title="Plans and payments">
        <AppOnlyAction action="manage your subscription" variant="icon" className="block w-full">
          <SettingRow icon="zap" label="Subscription" right={<Icon name="chevronRight" size={18} className="text-muted-foreground" />} />
        </AppOnlyAction>
        <AppOnlyAction action="invite friends and earn rewards" variant="icon" className="block w-full">
          <SettingRow icon="gift" label="Invite friends" right={<Icon name="chevronRight" size={18} className="text-muted-foreground" />} />
        </AppOnlyAction>
      </SettingSection>

      <SettingSection title="Notifications">
        {prefsError ? (
          <div className="px-4 pt-3">
            <FormAlert>{prefsError}</FormAlert>
          </div>
        ) : null}
        <SettingRow icon="briefcase" label="Job alerts" right={<Switch label="Job alerts" checked={prefs?.jobAlerts ?? true} onChange={(v) => changePref("jobAlerts", v)} disabled={!prefs} />} />
        <SettingRow icon="message" label="Messages" right={<Switch label="Messages" checked={prefs?.messages ?? true} onChange={(v) => changePref("messages", v)} disabled={!prefs} />} />
        <SettingRow icon="heart" label="Likes, comments and follows" right={<Switch label="Likes, comments and follows" checked={prefs?.activity ?? true} onChange={(v) => changePref("activity", v)} disabled={!prefs} />} />
      </SettingSection>

      <SettingSection title="App">
        <SettingRow icon="moon" label="Theme" value={themeLabel} onClick={() => setThemeOpen(true)} />
      </SettingSection>

      <SettingSection title="Help and legal">
        <AppOnlyAction action="get help from our team" variant="icon" className="block w-full">
          <SettingRow icon="helpCircle" label="Help" right={<Icon name="chevronRight" size={18} className="text-muted-foreground" />} />
        </AppOnlyAction>
        <AppOnlyAction action="report a problem" variant="icon" className="block w-full">
          <SettingRow icon="flag" label="Report a problem" right={<Icon name="chevronRight" size={18} className="text-muted-foreground" />} />
        </AppOnlyAction>
        <SettingRow icon="fileText" label="Terms of service" href={TERMS_URL} external />
      </SettingSection>

      <SettingSection title="Login">
        <button type="button" onClick={() => setLogoutOpen(true)} className="flex min-h-14 w-full items-center px-4 text-left text-base font-semibold text-primary hover:bg-muted/60">
          Log out
        </button>
        <button type="button" onClick={() => setDeleteOpen(true)} className="flex min-h-14 w-full items-center px-4 text-left text-base font-semibold text-destructive hover:bg-muted/60">
          Delete account
        </button>
      </SettingSection>

      <Sheet open={themeOpen} onClose={() => setThemeOpen(false)} title="Theme">
        <div className="mt-3 divide-y divide-border overflow-hidden rounded-control border border-border">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTheme(t.id);
                setThemeOpen(false);
              }}
              className={cn("flex h-14 w-full items-center justify-between px-4 text-left text-base", theme === t.id ? "font-semibold text-primary" : "text-foreground hover:bg-muted")}
            >
              {t.label}
              {theme === t.id ? <Icon name="check" size={18} /> : null}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Log out?"
        icon={
          <span className="flex h-12 w-12 items-center justify-center rounded-control bg-destructive/10 text-destructive">
            <Icon name="logOut" size={24} />
          </span>
        }
      >
        <p className="text-sm text-muted-foreground">You&apos;ll need to log in again to apply, post or message.</p>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setLogoutOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            onClick={async () => {
              await signOut();
              router.replace("/login");
            }}
          >
            Log out
          </Button>
        </div>
      </Sheet>

      <DeleteAccountSheet open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </div>
  );
}

function DeleteAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { signOut } = useSession();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => {
    setPassword("");
    setError("");
    onClose();
  };

  async function remove() {
    if (!password.trim()) return setError("Enter your current password to delete your account.");
    setBusy(true);
    setError("");
    try {
      await api("auth/account", { method: "DELETE", body: { password } });
      await signOut();
      router.replace("/");
    } catch (e) {
      setBusy(false);
      setError(errorMessage(e, "Couldn't delete your account."));
    }
  }

  return (
    <Sheet open={open} onClose={close} title="Delete account?">
      <p className="text-sm text-muted-foreground">This permanently deletes your account, profile, posts, messages, and other personal data. This cannot be undone.</p>
      <Input label="Current password" placeholder="Enter your password" isPassword value={password} onChange={(e) => (setPassword(e.target.value), setError(""))} error={error} autoComplete="current-password" className="mt-5" />
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={close} disabled={busy}>
          Cancel
        </Button>
        <Button variant="destructive" className="flex-1" onClick={remove} loading={busy}>
          Delete my account
        </Button>
      </div>
    </Sheet>
  );
}
