import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeftRight,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthContext } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
}

const navItems = [
  { href: "/", label: "仪表板", icon: LayoutDashboard },
  { href: "/assets", label: "资产管理", icon: Wallet },
  { href: "/insurance", label: "家庭保险", icon: Shield },
  { href: "/funding", label: "资金流向", icon: ArrowLeftRight },
  { href: "/import", label: "数据备份", icon: Database },
  { href: "/settings", label: "设置", icon: Settings },
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10">
        <TrendingUp className="h-6 w-6 text-accent" />
      </div>
      <div>
        <div className="text-xl font-bold text-accent">FamilyWealth</div>
        <p className="text-xs text-muted-foreground">家庭资产管理</p>
      </div>
    </div>
  );
}

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { logout } = useAuthContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => setMobileMenuOpen(false), [location]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  const navigation = (mobile = false) => (
    <nav aria-label="主导航" className={cn("space-y-1", mobile ? "p-3" : "flex-1 px-3")}>
      {navItems.map((item) => {
        const isActive = location === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-100dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="p-4">
          <Brand />
        </div>
        {navigation()}
        <div className="space-y-3 p-4">
          <div className="text-xs text-muted-foreground">独立备份 · 静态资产快照</div>
          <Button variant="outline" size="sm" className="w-full" onClick={logout}>
            <LogOut className="mr-2 h-4 w-4" />
            退出登录
          </Button>
        </div>
      </aside>

      <div className="flex min-h-100dvh flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center border-b border-border bg-card px-4">
          <button
            type="button"
            aria-label="打开导航菜单"
            onClick={() => setMobileMenuOpen(true)}
            className="mr-4 flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm text-muted-foreground">家庭资产管理系统</span>
          <span className="ml-auto rounded-md bg-accent/10 px-2 py-1 text-xs text-accent">备份站</span>
        </header>
        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">
          {children}
        </main>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="导航菜单">
          <button
            type="button"
            aria-label="关闭导航菜单"
            className="absolute inset-0 h-full w-full bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex h-full w-64 flex-col border-r border-sidebar-border bg-sidebar shadow-xl">
            <div className="flex items-center justify-between border-b border-sidebar-border p-4">
              <Brand />
              <button
                type="button"
                aria-label="关闭导航菜单"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navigation(true)}
            <div className="mt-auto p-4">
              <Button variant="outline" className="w-full" onClick={logout}>
                <LogOut className="mr-2 h-4 w-4" />
                退出登录
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
