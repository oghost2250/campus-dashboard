"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { UserRole } from "@prisma/client";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { navGroups } from "@/lib/nav";
import { useI18n } from "@/i18n/provider";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { QuickShortcuts } from "@/components/layout/quick-shortcuts";
import { UserMenu } from "@/components/layout/user-menu";
import { cn } from "@/lib/utils";

export type ShellUser = {
  name: string | null;
  email: string;
  image: string | null;
  isDeveloper: boolean;
  role: UserRole;
};

function usePageTitle() {
  const pathname = usePathname();
  const { t } = useI18n();

  if (pathname === "/dashboard/settings") return t.common.settings;

  for (const group of navGroups) {
    for (const item of group.items) {
      if (item.href === "/dashboard") {
        if (pathname === "/dashboard") return t.nav[item.id];
      } else if (pathname.startsWith(item.href)) {
        return t.nav[item.id];
      }
    }
  }

  return t.nav.dashboard;
}

export function Topbar({
  user,
  onOpenSidebar,
}: {
  user: ShellUser;
  onOpenSidebar: () => void;
}) {
  const { t } = useI18n();
  const title = usePageTitle();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="sticky top-0 z-30">
      <header
        className={cn(
          "relative flex items-center gap-2 border-b border-border/60 px-4 backdrop-blur-xl transition-[height,background-color,box-shadow] duration-300 md:px-6",
          scrolled
            ? "h-14 bg-background/80 shadow-[0_10px_30px_-24px_rgba(0,0,0,0.55)]"
            : "h-16 bg-background/60",
        )}
      >
        <span
          aria-hidden
          className="hairline-gradient pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-60"
        />
        <Button
          variant="ghost"
          size="icon"
          className="size-9 rounded-lg lg:hidden"
          onClick={onOpenSidebar}
          aria-label={t.common.openMenu}
        >
          <Menu className="size-5" />
        </Button>

        <p className="min-w-0 truncate text-sm font-semibold tracking-tight">
          {title}
        </p>

        <div className="ms-auto flex items-center gap-1">
          <LocaleToggle />
          <ThemeToggle />
          <Separator orientation="vertical" className="mx-1.5 h-5" />
          <UserMenu user={user} />
        </div>
      </header>

      <div className="border-b border-border/60 bg-background/50 px-4 py-1.5 backdrop-blur-xl md:px-6">
        <QuickShortcuts />
      </div>
    </div>
  );
}
