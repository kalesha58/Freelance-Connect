"use client";

import { usePathname } from "next/navigation";
import { TabBar } from "../ui";
import { Icon } from "./icons";
import { MAIN_TABS, activeTab } from "./nav";

const DETAIL_SCREEN = /^\/((jobs|u)\/[^/]+|settings(\/.*)?|profile(\/.*)?)$/;

/** Phone layout: the app's floating pill tab bar, fixed to the bottom. */
export function MobileTabBar() {
  return <MobileTabBarView pathname={usePathname()} />;
}

/** Same bar without reading the URL; also used as the loading fallback (no tab highlighted). */
export function MobileTabBarView({ pathname }: { pathname: string }) {
  // Detail screens open on top of the tabs in the app, so they have no tab bar.
  if (DETAIL_SCREEN.test(pathname)) return null;
  const items = MAIN_TABS.map((t) => ({
    href: t.href,
    label: t.label === "Notifications" ? "Alerts" : t.label,
    icon: <Icon name={t.icon} size={20} />,
  }));
  return (
    <div className="fixed inset-x-4 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 lg:hidden">
      <TabBar items={items} activeHref={activeTab(pathname)} />
    </div>
  );
}
