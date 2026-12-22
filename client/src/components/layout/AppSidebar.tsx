"use client";

import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Boxes, History, LayoutDashboard, LogOut, Settings, Zap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Brand } from "@/components/brand";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/workspace", label: "API Workspace", icon: Zap },
  { href: "/collections", label: "Collections", icon: Boxes },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface AppSidebarProps {
  user: { name: string; email: string };
}

export function AppSidebar({ user }: AppSidebarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
    navigate("/login", { replace: true });
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-slate-800 bg-[#0a0f1b] md:flex">
        <div className="border-b border-slate-800 px-5 py-4">
          <Link to="/dashboard" aria-label="APIForge dashboard">
            <Brand />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                to={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                  active
                    ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/20"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <p className="truncate text-sm font-medium text-slate-200">{user.name}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-rose-300 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            {loggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>
      </aside>

      {/* Mobile top navigation */}
      <nav className="flex gap-1 overflow-x-auto border-b border-slate-800 bg-[#0a0f1b] px-3 py-2 md:hidden" aria-label="Mobile">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
              isActive(item.href) ? "bg-emerald-500/10 text-emerald-300" : "text-slate-400"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
