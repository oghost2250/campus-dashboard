"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { AuroraBackground } from "@/components/motion/aurora-background";
import { BottomTabs } from "@/components/layout/bottom-tabs";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Topbar, type ShellUser } from "@/components/layout/topbar";
import { useI18n } from "@/i18n/provider";

/**
 * A hairline that sweeps across the top of the viewport on every navigation,
 * so a route change feels immediate even before the page data lands.
 */
function RouteProgress() {
  const pathname = usePathname();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setTick((value) => value + 1);
  }, [pathname]);

  return (
    <motion.div
      key={tick}
      aria-hidden
      initial={{ scaleX: 0, opacity: 0.9 }}
      animate={{ scaleX: 1, opacity: 0 }}
      transition={{ duration: 0.9, ease: "easeOut" }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-primary via-chart-3 to-chart-2"
    />
  );
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { isRtl, t } = useI18n();

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <AuroraBackground />
      <RouteProgress />

      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[268px] border-e border-sidebar-border/70 bg-sidebar/70 backdrop-blur-2xl lg:block">
        <SidebarNav
          scope="desktop"
          role={user.role}
          isDeveloper={user.isDeveloper}
        />
      </aside>

      <div className="relative z-10 lg:ps-[268px]">
        <Topbar user={user} onOpenSidebar={() => setMobileOpen(true)} />

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side={isRtl ? "right" : "left"}
            className="w-[286px] gap-0 p-0"
          >
            <SheetTitle className="sr-only">{t.common.openMenu}</SheetTitle>
            <SheetDescription className="sr-only">
              {t.nav.overview}
            </SheetDescription>
            <SidebarNav
              scope="mobile"
              role={user.role}
              isDeveloper={user.isDeveloper}
              onNavigate={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 md:px-8 md:pt-8 lg:pb-20">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      <BottomTabs />
    </div>
  );
}
