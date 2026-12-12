import { useState, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Wallet,
  ArrowLeftRight,
  Settings as SettingsIcon,
  PanelLeftClose,
  BarChart3,
  Plus,
  Sun,
  Moon,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { isMockMode } from '../api';
import { Logo } from './Logo';
import { useTheme } from '../context/ThemeContext';
import { useQuickActions } from '../context/QuickActionContext';

export function Layout() {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { openCreateOperation } = useQuickActions();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = localStorage.getItem('finflow_sidebar_collapsed');
    return saved !== null ? saved === 'true' : false;
  });

  useEffect(() => {
    localStorage.setItem('finflow_sidebar_collapsed', String(isCollapsed));
  }, [isCollapsed]);

  const navItems = [
    { name: 'Дашборд', path: '/', icon: BarChart3 },
    { name: 'Операции', path: '/transactions', icon: ArrowLeftRight },
    { name: 'Баланс', path: '/wallet', icon: Wallet },
    { name: 'Настройки', path: '/settings', icon: SettingsIcon },
  ];

  return (
    <div className="flex h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside
        className={cn(
          'bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] flex flex-col transition-all duration-300 shrink-0',
          isCollapsed ? 'w-[72px]' : 'w-60'
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'px-4 h-16 flex items-center shrink-0',
            isCollapsed ? 'justify-center' : 'justify-between'
          )}
        >
          {!isCollapsed ? (
            <>
              <Link to="/" className="flex items-center gap-2.5 group">
                <Logo className="h-7 w-7 shrink-0" />
                <span className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)]">
                  FinFlow
                </span>
              </Link>
              <button
                onClick={() => setIsCollapsed(true)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] rounded-xl transition-colors cursor-pointer"
                title="Свернуть меню"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsCollapsed(false)}
              className="p-2 rounded-xl hover:bg-[var(--bg-surface-hover)] transition-colors flex items-center justify-center cursor-pointer"
              title="Развернуть меню"
            >
              <Logo className="h-7 w-7 shrink-0" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/'
                ? location.pathname === '/' || location.pathname === '/dashboard'
                : location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                title={isCollapsed ? item.name : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap overflow-hidden',
                  isActive
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-xs border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] border border-transparent',
                  isCollapsed && 'justify-center px-0'
                )}
              >
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] shrink-0 transition-colors',
                    isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                  )}
                />
                {!isCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}

          {/* Primary Quick Add CTA */}
          <div className="pt-3">
            <button
              type="button"
              onClick={() => openCreateOperation()}
              title={isCollapsed ? 'Добавить операцию' : undefined}
              className={cn(
                'w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-sm font-medium transition-all shadow-xs cursor-pointer',
                isCollapsed ? 'px-0' : 'px-4'
              )}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span>Добавить</span>}
            </button>
          </div>
        </nav>

        {/* Footer: Theme Toggle & Mock Badge */}
        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
          {isMockMode && !isCollapsed && (
            <div className="px-3 py-1 rounded-lg bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] font-mono text-[10px] tracking-wider text-center select-none">
              MOCK DATA
            </div>
          )}

          {!isCollapsed ? (
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              title="Переключить тему"
            >
              <span className="flex items-center gap-2">
                {theme === 'light' ? (
                  <Sun className="w-4 h-4 text-[var(--text-muted)]" />
                ) : (
                  <Moon className="w-4 h-4 text-[var(--accent-teal)]" />
                )}
                <span>{theme === 'light' ? 'Светлая тема' : 'Тёмная тема'}</span>
              </span>
              <span className="w-8 h-4.5 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-control)] p-0.5 flex items-center">
                <span
                  className={cn(
                    'w-3 h-3 rounded-full transition-transform',
                    theme === 'dark'
                      ? 'translate-x-3.5 bg-[var(--accent-teal)]'
                      : 'translate-x-0 bg-[var(--text-secondary)]'
                  )}
                />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-center p-2.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              title={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          )}
        </div>
      </aside>

      <main className="flex-1 overflow-auto bg-[var(--bg-canvas)]">
        <Outlet />
      </main>
    </div>
  );
}
