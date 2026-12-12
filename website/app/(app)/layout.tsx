import { Suspense } from "react";
import { AppHeader } from "../../components/app/AppHeader";
import { GetAppCard } from "../../components/app/GetAppCard";
import { MobileTabBar, MobileTabBarView } from "../../components/app/MobileTabBar";
import { SideNav, SideNavView } from "../../components/app/SideNav";

/**
 * Web version of the app's main shell.
 * Phone: header + content + floating tab bar, exactly like the app.
 * Desktop: the tabs move to a left sidebar and a right column promotes the app.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1">
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">
        <Suspense fallback={<SideNavView pathname="" />}>
          <SideNav />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-14 border-b border-border bg-card" />}>
          <AppHeader />
        </Suspense>
        <div className="flex flex-1 gap-6 lg:px-6 lg:py-6">
          <main className="mx-auto w-full min-w-0 max-w-2xl flex-1 pb-28 has-[[data-screen-bar]]:pb-0 lg:pb-6 lg:has-[[data-screen-bar]]:pb-6">{children}</main>
          <aside className="hidden w-80 shrink-0 xl:block">
            <div className="sticky top-20">
              <GetAppCard />
            </div>
          </aside>
        </div>
      </div>

      <Suspense fallback={<MobileTabBarView pathname="" />}>
        <MobileTabBar />
      </Suspense>
    </div>
  );
}
