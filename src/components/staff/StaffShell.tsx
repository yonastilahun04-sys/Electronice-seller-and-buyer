import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSelect } from '../LanguageSelect';

export interface StaffNavItem {
  id: string;
  label: string;
  count?: number;
}

interface StaffShellProps {
  title: string;
  roleLabel: string;
  navItems: StaffNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}

export function StaffShell({
  title,
  roleLabel,
  navItems,
  activeTab,
  onSelectTab,
  children,
}: StaffShellProps) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem = navItems.find((item) => item.id === activeTab);

  const handleLogout = () => {
    logout();
    navigate(user?.role === 'MANAGER' ? '/manager/login' : '/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-[#E2E8F0] flex-col">
        <div className="min-h-16 py-3 px-6 border-b border-[#E2E8F0] flex flex-col justify-center">
          <span className="font-display text-sm font-bold tracking-tight text-[#0F172A] leading-snug">
            Electronics Seller And buyer
          </span>
          <span className="text-[11px] font-medium text-[#475569] mt-0.5">{roleLabel}</span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white/80' : 'text-[#0A4D3C]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8F0]">
          <p className="text-xs font-semibold text-[#0F172A] truncate">{user?.name}</p>
          <p className="text-xs text-[#475569] truncate mt-0.5">{user?.email}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-lg hover:bg-slate-50 hover:text-[#0F172A] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t('nav.signOut')}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white border-r border-[#E2E8F0] flex flex-col h-full">
            <div className="h-16 px-5 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#0F172A]">
                Electronics Seller And buyer · {roleLabel}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-[#475569] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg cursor-pointer ${
                      active ? 'bg-[#0F172A] text-white' : 'text-[#475569]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="font-mono text-xs tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#475569] truncate">
              <span className="font-medium text-[#0F172A]">{title}</span>
              {activeItem && (
                <>
                  <span className="mx-2 text-slate-300">/</span>
                  <span>{activeItem.label}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageSelect />
            <span className="hidden sm:inline text-xs font-medium text-[#475569] whitespace-nowrap">
              {user?.name}
            </span>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
