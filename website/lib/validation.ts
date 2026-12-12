/** Same rules and messages as the app (client/src/utils/validation.ts) and the server. */
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export const PASSWORD_RULES = [
  { label: "At least 6 characters", test: (p: string) => p.length >= 6 },
  { label: "Contains an uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "Contains a number", test: (p: string) => /\d/.test(p) },
  { label: "Contains a special character (@$!%*?&)", test: (p: string) => /[@$!%*?&]/.test(p) },
];

export const isValidPassword = (p: string) => PASSWORD_RULES.every((r) => r.test(p));

/** Signup strength bar, same thresholds as the app's SignupScreen. */
export function passwordStrength(p: string): { label: string; tone: "error" | "warning" | "secondary" | "success"; pct: number } | null {
  if (!p) return null;
  if (p.length < 6) return { label: "Too short", tone: "error", pct: 25 };
  if (p.length < 8) return { label: "Weak", tone: "warning", pct: 50 };
  if (p.length < 12) return { label: "Good", tone: "secondary", pct: 75 };
  return { label: "Strong", tone: "success", pct: 100 };
}

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export function maskEmail(email: string): string {
  if (!email.includes("@")) return `${email.slice(0, 3)}***${email.slice(-3)}`;
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}***@${domain}`;
}
