import { cn } from "../../lib/cn";
import { PASSWORD_RULES } from "../../lib/validation";
import { Icon } from "../app/icons";

/** "Password requirements" checklist from the app's ResetPasswordScreen. */
export function PasswordRules({ password, confirm }: { password: string; confirm?: string }) {
  const rules = [...PASSWORD_RULES.map((r) => ({ label: r.label, ok: r.test(password) }))];
  if (confirm !== undefined) rules.push({ label: "Passwords match", ok: !!password && password === confirm });
  return (
    <div className="mb-6 rounded-control bg-muted p-4">
      <p className="mb-2 text-sm font-semibold text-foreground">Password requirements</p>
      <ul className="space-y-1.5">
        {rules.map((r) => (
          <li key={r.label} className={cn("flex items-center gap-2 text-sm", r.ok ? "text-success" : "text-muted-foreground")}>
            <span className={cn("flex h-4 w-4 items-center justify-center rounded-chip", r.ok ? "bg-success text-white" : "border border-border")}>
              {r.ok ? <Icon name="check" size={11} strokeWidth={3} /> : null}
            </span>
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
