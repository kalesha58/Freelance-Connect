import type { IconName } from "./icons";

/** Main sections, in the same order and with the same names as the app's bottom tabs. */
export const MAIN_TABS: { href: string; label: string; icon: IconName; match: string[] }[] = [
  { href: "/community", label: "Community", icon: "community", match: ["/community"] },
  { href: "/jobs", label: "Jobs", icon: "briefcase", match: ["/jobs", "/freelancers", "/u/"] },
  { href: "/create", label: "Create", icon: "plus", match: ["/create"] },
  { href: "/my-jobs", label: "My jobs", icon: "folder", match: ["/my-jobs"] },
  { href: "/notifications", label: "Notifications", icon: "bell", match: ["/notifications"] },
];

export function activeTab(pathname: string): string {
  return MAIN_TABS.find((t) => t.match.some((m) => pathname === m || pathname.startsWith(m.endsWith("/") ? m : `${m}/`)))?.href ?? "";
}
