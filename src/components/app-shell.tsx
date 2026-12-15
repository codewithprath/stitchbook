"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import {
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardList,
  Gem,
  Home,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { StitchBookLogo } from "@/components/brand/stitchbook-assets";
import { logout } from "@/features/auth/actions";
import { GlobalSearchDialog } from "@/features/search/components/global-search-dialog";
import { DevOverflowCheck } from "@/components/dev-overflow-check";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/jewellery", label: "Jewellery", icon: Gem },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/more/settings", label: "Settings", icon: Settings },
] as const;

const MOBILE_LEFT_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/customers", label: "Customers", icon: Users },
] as const;

const MOBILE_RIGHT_ITEMS = [
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/more", label: "More", icon: Menu },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-dvh w-full max-w-full min-w-0 bg-background">
      {/* Desktop Plum Left Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:bg-[#7A1F48] md:text-[#FFF6EE] dark:md:bg-[#200D17] dark:md:border-r dark:md:border-border">
        <div className="flex h-20 items-center border-b border-white/10 px-5">
          <Link href="/" className="block">
            <StitchBookLogo variant="sidebar" showTagline />
          </Link>
        </div>

        <nav className="flex-1 space-y-1.5 p-3.5" aria-label="Primary navigation">
          {DESKTOP_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex min-h-[46px] items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-white/18 text-white shadow-sm"
                    : "text-[#FFF6EE]/80 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0",
                    active ? "text-[#D4AF37]" : "text-[#FFF6EE]/80"
                  )}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3.5">
          <button
            type="button"
            disabled={isPending}
            onClick={() => startTransition(() => logout())}
            className="flex min-h-[46px] w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold text-[#FFF6EE]/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span>{isPending ? "Logging out..." : "Logout"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 w-full flex-1 flex-col md:pl-64">
        {/* Mobile Header */}
        <header className="sticky top-0 left-0 right-0 z-30 flex h-16 w-full min-w-0 items-center justify-between gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-4 md:hidden">
          <Link href="/" className="min-w-0 shrink">
            <StitchBookLogo />
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global search"
              className="flex h-11 items-center gap-2 rounded-full border border-border bg-[#FFF9F4] dark:bg-[#2E1522] pl-2 pr-1.5 text-sm text-muted-foreground sm:pl-3.5"
            >
              <span className="hidden min-[380px]:inline">Search</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D4AF37] text-[#2A1620]">
                <Search className="h-4 w-4" />
              </span>
            </button>

            <Link
              href="/calendar"
              aria-label="Delivery reminders"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#7A1F48] dark:text-[#FFF6EE] hover:bg-accent"
            >
              <Bell className="h-5 w-5" />
            </Link>
          </div>
        </header>

        {/* Desktop Top Bar */}
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-8 backdrop-blur md:flex">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex min-h-[46px] w-full max-w-lg items-center justify-between rounded-full border border-border bg-[#FFF9F4] dark:bg-[#2E1522] pl-4 pr-1.5 text-sm text-muted-foreground transition-colors hover:border-[#D4AF37]"
          >
            <span>Search customers or order #...</span>
            <span className="flex items-center gap-2">
              <kbd className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Ctrl K
              </kbd>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D4AF37] text-[#2A1620]">
                <Search className="h-4 w-4" />
              </span>
            </span>
          </button>

          <Link
            href="/calendar"
            aria-label="Delivery calendar & reminders"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-[#7A1F48] dark:text-[#FFF6EE] hover:bg-accent"
          >
            <Bell className="h-5 w-5" />
          </Link>
        </header>

        <main className="w-full min-w-0 flex-1 px-3 py-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-4 md:px-8 md:py-6 md:pb-8">
          <div className="mx-auto w-full min-w-0 max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar with Raised Center Plum "+" FAB */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 left-0 right-0 z-30 flex w-full min-w-0 items-end justify-around border-t border-border bg-card/98 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:px-2 md:hidden"
      >
        {MOBILE_LEFT_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 pt-1.5 text-xs font-semibold transition-colors",
                active
                  ? "text-[#7A1F48] dark:text-[#F3B7CE]"
                  : "text-muted-foreground"
              )}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#7A1F48] dark:bg-[#D4AF37]" />
              )}
              <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
              <span>{label}</span>
            </Link>
          );
        })}

        {/* Raised Center Plum "+" Button */}
        <div className="relative -mt-6 flex flex-col items-center justify-center px-2 pb-2">
          <Link
            href="/orders/new"
            aria-label="New Order"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[#7A1F48] text-[#D4AF37] shadow-[0_6px_18px_rgba(122,31,72,0.35)] ring-4 ring-background transition-transform active:scale-95"
          >
            <Plus className="h-7 w-7 stroke-[2.5]" />
          </Link>
        </div>

        {MOBILE_RIGHT_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 pt-1.5 text-xs font-semibold transition-colors",
                active
                  ? "text-[#7A1F48] dark:text-[#F3B7CE]"
                  : "text-muted-foreground"
              )}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-10 rounded-full bg-[#7A1F48] dark:bg-[#D4AF37]" />
              )}
              <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      {process.env.NODE_ENV === "development" && <DevOverflowCheck />}
    </div>
  );
}
