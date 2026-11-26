"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu, X } from "lucide-react";

export type NavItem = { href: string; label: string; icon: React.ReactNode; exact?: boolean; badge?: number };

export function AppNav({ items, brand, user, logout, headerExtra }: { items: NavItem[]; brand: React.ReactNode; user: React.ReactNode; logout: () => Promise<void>; headerExtra?: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));
  const links = (
    <ul className="space-y-1">
      {items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
              active(i) ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="[&>svg]:h-4 [&>svg]:w-4">{i.icon}</span>
            <span className="flex-1">{i.label}</span>
            {!!i.badge && <span className="rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{i.badge}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
  const footer = (
    <div className="border-t border-slate-200 p-3">
      <div className="mb-2 px-3 text-xs text-slate-500">{user}</div>
      <form action={logout}>
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </form>
    </div>
  );
  return (
    <>
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        {brand}
        <div className="flex items-center gap-1">
          {headerExtra}
          <button className="btn-ghost btn-sm relative" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
            {items.some((i) => i.badge) && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />}
          </button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <nav className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between p-4">
              {brand}
              <button className="btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3">{links}</div>
            {footer}
          </nav>
        </div>
      )}
      <nav className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="p-5">{brand}</div>
        <div className="flex-1 overflow-y-auto px-3">{links}</div>
        {footer}
      </nav>
    </>
  );
}
