"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  BookOpenCheck,
  FileText,
  Home,
  LogOut,
  Mic,
  PenTool,
  Settings,
  SlidersHorizontal,
} from "lucide-react";

interface AppShellProps {
  user: {
    name: string;
    email: string;
    role: string;
  };
  children: React.ReactNode;
}

const MOBILE_NAV_ITEMS = [
  { href: "/dashboard", label: "Trang chủ", icon: Home },
  { href: "/writing", label: "Writing", icon: PenTool },
  { href: "/speaking", label: "Speaking", icon: Mic },
  { href: "/documents", label: "Tài liệu", icon: FileText },
  { href: "/notebook", label: "Sổ từ", icon: BookOpen },
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const desktopNavItems = [
    ...MOBILE_NAV_ITEMS,
    ...(user.role === "admin"
      ? [{ href: "/calibration", label: "Hiệu chỉnh AI", icon: SlidersHorizontal }]
      : []),
    { href: "/settings", label: "Cài đặt", icon: Settings },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-100">
          <div className="h-9 w-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="font-bold text-slate-900 leading-tight">TTIE IELTS</p>
            <p className="text-xs text-slate-500">Academic W & S</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {user.name}
              </p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-red-600 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 flex items-center justify-between bg-white border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <BookOpenCheck className="h-4 w-4" />
          </div>
          <span className="font-bold text-slate-900 text-sm">TTIE IELTS</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            title="Cài đặt"
            className="text-slate-600 hover:text-blue-600"
          >
            <Settings className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs text-slate-600 hover:text-red-600 flex items-center gap-1"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 grid grid-cols-5">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
                active ? "text-blue-600" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
