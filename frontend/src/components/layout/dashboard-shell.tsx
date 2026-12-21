"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { NotificationMenu, type NotificationItem } from "@/features/activity/notification-menu";
import { navigationItems } from "@/config/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";

type DashboardShellProps = {
  children: React.ReactNode;
  organization: { name: string; role: "super_admin" | "admin" | "staff" | "user" };
  user: { name: string; email: string };
  notifications: NotificationItem[];
  unreadCount: number;
};

export function DashboardShell({ children, organization, user, notifications, unreadCount }: DashboardShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || user.email.slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <AnimatePresence>
        {mobileOpen ? (
          <motion.button
            type="button"
            aria-label="Close navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
          />
        ) : null}
      </AnimatePresence>
      <motion.aside
        animate={{ width: collapsed ? 82 : 256 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white text-slate-700 shadow-sm md:sticky md:top-0 md:h-screen ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
        style={{ width: collapsed ? 82 : 256 }}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
          <BrandLogo
            href="/dashboard"
            compact={collapsed}
            className="h-10"
          />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 md:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>
        <div className={`border-b border-slate-100 px-4 py-4 ${collapsed ? "px-3" : ""}`}>
          {!collapsed ? (
            <>
              <p className="truncate text-sm font-semibold text-slate-900">{organization.name}</p>
              <p className="mt-1 text-xs capitalize text-slate-500">{organization.role.replace("_", " ")}</p>
            </>
          ) : (
            <span className="mx-auto flex size-9 items-center justify-center rounded-lg bg-blue-50 text-xs font-semibold text-blue-800" title={organization.name}>
              {organization.name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <nav aria-label="Main navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-5">
          {!collapsed ? <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.16em] text-slate-400 uppercase">Workspace</p> : null}
          {navigationItems.filter((item) => item.roles.includes(organization.role)).map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                title={collapsed ? label : undefined}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                  active ? "bg-blue-50 text-blue-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <Icon size={18} className={active ? "text-blue-700" : "text-slate-400"} aria-hidden="true" />
                {!collapsed ? <span>{label}</span> : null}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="hidden h-10 w-full items-center justify-center gap-3 rounded-lg px-3 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900 md:flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight size={18} /> : <><ChevronsLeft size={18} /><span>Collapse sidebar</span></>}
          </button>
        </div>
      </motion.aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Open navigation">
              <Menu size={19} />
            </button>
            <p className="hidden text-sm font-medium text-slate-500 sm:block">Workspace</p>
          </div>
          <div className="flex items-center gap-3">
            <NotificationMenu initialItems={notifications} initialUnreadCount={unreadCount} />
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1.5 hover:bg-slate-100">
                <span className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{initials}</span>
                <span className="hidden max-w-36 truncate text-sm font-medium text-slate-700 sm:block">{user.name || user.email}</span>
              </summary>
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <p className="truncate px-3 py-2 text-xs text-slate-500">{user.email}</p>
                <form action={logoutAction}>
                  <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    <LogOut size={16} aria-hidden="true" /> Sign out
                  </button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <motion.main
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="mx-auto w-full min-w-0 max-w-360 px-3 py-5 sm:px-7 sm:py-7 lg:px-9"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
