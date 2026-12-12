"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "../../../../components/app/icons";
import { FormAlert } from "../../../../components/auth/AuthShell";
import { SettingSection } from "../../../../components/settings/SettingRow";
import { useSession } from "../../../../components/session/SessionProvider";
import { Button, Input } from "../../../../components/ui";
import { api, errorMessage } from "../../../../lib/client-api";
import { cn } from "../../../../lib/cn";
import { isValidPassword } from "../../../../lib/validation";

/** Web version of the app's SecurityScreen. */
export function SecurityScreen() {
  const router = useRouter();
  const { user, status, signOut } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (status !== "signed-in" || !user) {
    return (
      <div className="flex justify-center py-16">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading" />
      </div>
    );
  }

  const rules = [
    { label: "At least 6 characters", ok: next.length >= 6 },
    { label: "An uppercase letter", ok: /[A-Z]/.test(next) },
    { label: "A number", ok: /\d/.test(next) },
    { label: "A special character (@ $ ! % * ? &)", ok: /[@$!%*?&]/.test(next) },
    { label: "New password matches confirmation", ok: !!next && next === confirm },
    { label: "Different from your current password", ok: !!next && next !== current },
  ];
  const valid = !!current && isValidPassword(next) && next === confirm && next !== current;
  const created = (user as { createdAt?: string }).createdAt;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      await api("auth/change-password", { method: "POST", body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, "Couldn't update password."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pb-10 pt-4 lg:pt-6">
      <SettingSection title="Account">
        <Row label="Email" value={user.email} />
        <Row label="Verification" value={user.emailVerified === false ? "Not verified" : "Verified"} tone={user.emailVerified === false ? "text-warning" : "text-success"} />
        {created ? <Row label="Member since" value={new Date(created).toLocaleDateString(undefined, { month: "long", year: "numeric" })} /> : null}
      </SettingSection>

      <SettingSection title="Change password">
        <form onSubmit={onSubmit} className="p-4" noValidate>
          {done ? <FormAlert tone="success">Password updated. Your account password has been changed.</FormAlert> : null}
          {error ? <FormAlert>{error}</FormAlert> : null}
          <Input label="Current password" placeholder="Enter current password" isPassword value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          <Input label="New password" placeholder="At least 6 chars, 1 uppercase, 1 number, 1 symbol" isPassword value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          <Input label="Confirm new password" placeholder="Re-enter new password" isPassword value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          <ul className="mb-6 space-y-1.5">
            {rules.map((r) => (
              <li key={r.label} className={cn("flex items-center gap-2 text-sm", r.ok ? "text-success" : "text-muted-foreground")}>
                <Icon name={r.ok ? "checkCircle" : "info"} size={15} />
                {r.label}
              </li>
            ))}
          </ul>
          <Button type="submit" loading={busy} disabled={!valid} className="w-full">
            Change password
          </Button>
        </form>
      </SettingSection>

      <SettingSection title="This device">
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.replace("/login");
          }}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-base font-semibold text-destructive hover:bg-muted/60"
        >
          <Icon name="logOut" size={18} />
          Sign out of this device
        </button>
      </SettingSection>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("truncate text-sm font-semibold text-foreground", tone)}>{value}</span>
    </div>
  );
}
