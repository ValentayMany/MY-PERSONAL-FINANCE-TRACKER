import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  CreditCard,
  PiggyBank,
  CalendarRange,
  FileBarChart2,
  Settings,
  BookOpen,
  LogOut,
  Menu,
  X,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/income', label: 'รายรับ', icon: TrendingUp },
  { to: '/expenses', label: 'รายจ่าย', icon: TrendingDown },
  { to: '/debt', label: 'หนี้สิน', icon: CreditCard },
  { to: '/savings', label: 'เงินออม', icon: PiggyBank },
  { to: '/planner', label: 'แผนรายเดือน', icon: CalendarRange },
  { to: '/reports', label: 'รายงาน', icon: FileBarChart2 },
  { to: '/settings', label: 'ตั้งค่า', icon: Settings },
  { to: '/guide', label: 'คู่มือใช้งาน', icon: BookOpen },
];

export const AppLayout: React.FC = () => {
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ui_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('ui_sidebar_collapsed', String(next));
    } catch {
      // ignore UI preference storage error
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-white border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-blue-600 p-2 text-white">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Finance Tracker</p>
            <p className="text-[11px] text-slate-500">2026–2027</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <NavLink
            to="/guide"
            className={({ isActive }) =>
              `rounded-xl p-2 transition-colors ${
                isActive ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-100'
              }`
            }
            aria-label="คู่มือใช้งาน"
            title="คู่มือใช้งาน"
          >
            <BookOpen className="w-5 h-5" />
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            aria-label={mobileOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            aria-expanded={mobileOpen}
            aria-controls="app-sidebar"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        id="app-sidebar"
        aria-label="เมนูหลัก"
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-white border-r border-slate-200 flex flex-col transition-all duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'w-64'}`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="rounded-xl bg-blue-600 p-2 text-white shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <p className="text-sm font-bold text-slate-900 truncate">Finance Tracker</p>
                <p className="text-[11px] text-slate-500">แผนการเงิน 2026–2027</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title={collapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
            aria-label={collapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          {!collapsed && user && (
            <div className="mb-2 px-3 py-1.5">
              <p className="text-xs font-medium text-slate-900 truncate">{user.email}</p>
              <p className="text-[11px] text-emerald-600">เชื่อมต่อ Supabase แล้ว</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
            title="ออกจากระบบ"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>ออกจากระบบ</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="เมนูลัดมือถือ"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {[
            { to: '/', label: 'ภาพรวม', icon: LayoutDashboard },
            { to: '/income', label: 'รายรับ', icon: TrendingUp },
            { to: '/expenses', label: 'รายจ่าย', icon: TrendingDown },
            { to: '/savings', label: 'ออมเงิน', icon: PiggyBank },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-blue-600 bg-blue-50/80'
                      : 'text-slate-500 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-900"
          >
            <Menu className="w-5 h-5" />
            <span>ทั้งหมด</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
