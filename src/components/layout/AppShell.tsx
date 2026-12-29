'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coffee,
  Database,
  FlaskConical,
  Home,
  MoreHorizontal,
  NotebookPen,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { NAV_LABELS, tText } from '@/lib/i18n';
import { LogShakeModal } from '../journal/LogShakeModal';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    state,
    isHydrated,
    storageMode,
    supabaseUser,
    toasts,
    dismissToast,
    openLogModal,
    updateProfile,
  } = useShakeLab();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const lang = state.profile.language || 'en';
  const unpurchasedCount = state.shopping_items.filter((s) => !s.purchased).length;

  // Register lightweight PWA service worker on deployed origins; unregister stale SW on localhost dev
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1'
      ) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister()))
          .catch(() => {});
      } else {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    }
  }, []);

  // Close mobile "More" drawer on navigation
  useEffect(() => {
    setMobileMoreOpen(false);
  }, [pathname]);

  const navItems = [
    { href: '/', label: NAV_LABELS.home[lang], Icon: Home },
    { href: '/recipes', label: NAV_LABELS.recipes[lang], Icon: BookOpen },
    { href: '/builder', label: NAV_LABELS.builder[lang], Icon: FlaskConical },
    { href: '/journal', label: NAV_LABELS.journal[lang], Icon: NotebookPen },
    { href: '/planner', label: NAV_LABELS.planner[lang], Icon: CalendarDays },
    { href: '/pantry', label: NAV_LABELS.pantry[lang], Icon: Package },
    {
      href: '/shopping-list',
      label: NAV_LABELS.shopping[lang],
      Icon: ShoppingBag,
      badge: unpurchasedCount > 0 ? unpurchasedCount : undefined,
    },
    { href: '/analytics', label: NAV_LABELS.analytics[lang], Icon: BarChart3 },
    { href: '/settings', label: NAV_LABELS.settings[lang], Icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-cafe-bg text-cafe-text">
      {/* ==================== DESKTOP COLLAPSIBLE SIDEBAR ==================== */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-cafe-border bg-white/95 backdrop-blur-md sticky top-0 h-dvh transition-all duration-300 no-print ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div className="px-4 pt-5 pb-4 border-b border-cafe-border/70 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <svg
              width={36}
              height={44}
              viewBox="0 0 40 48"
              aria-hidden="true"
              className="w-9 h-11 shrink-0"
            >
              <ellipse cx="20" cy="44" rx="11" ry="2.2" fill="#D5B28A" />
              <ellipse cx="20" cy="42.5" rx="8" ry="1.8" fill="#FFFDF9" stroke="#9B826B" strokeWidth="1.2" />
              <path d="M17 35 L16 42 L24 42 L23 35 Z" fill="#FFFDF9" stroke="#9B826B" strokeWidth="1.2" />
              <path d="M9 10 L31 10 L26.5 35 Q20 37 13.5 35 Z" fill="#B99A80" stroke="#7A5D47" strokeWidth="1.3" />
              <path d="M10.5 18 Q20 22 29.5 17.5 L28.6 22.5 Q20 26.5 11.4 22.5 Z" fill="#FFFDF9" opacity="0.88" />
              <path d="M13 28.5 L27 28.5 L26.3 35 Q20 37 13.7 35 Z" fill="#6E4735" />
              <ellipse cx="20" cy="10" rx="11" ry="2.4" fill="#F4E8D4" stroke="#7A5D47" strokeWidth="1.2" />
            </svg>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-serif text-xl font-bold tracking-tight text-cafe-text leading-tight truncate">
                  My Shake Lab
                </span>
                <span className="block text-[11px] italic text-cafe-muted truncate">
                  A little happiness in every glass.
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-xl text-cafe-muted hover:bg-cafe-bg shrink-0"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Prominent Quick-Action: Log a Shake */}
        <div className="px-3 pt-4 pb-2">
          <button
            type="button"
            onClick={() => openLogModal()}
            className={`w-full flex items-center justify-center gap-2 rounded-2xl bg-cafe-coffee text-white font-semibold shadow-sm hover:bg-[#46342A] transition-all ${
              collapsed ? 'p-3' : 'px-4 py-3 text-sm'
            }`}
            title={NAV_LABELS.logShake[lang]}
          >
            <Plus className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{NAV_LABELS.logShake[lang]}</span>}
          </button>
        </div>

        {/* Primary 9-Section Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-cafe-vanilla/85 text-cafe-coffee font-semibold'
                    : 'text-cafe-muted hover:bg-cafe-bg hover:text-cafe-text'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <item.Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-cafe-coffee' : 'text-cafe-muted'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!collapsed && item.badge !== undefined && (
                  <span className="ml-2 rounded-full bg-cafe-coffee text-white text-[11px] font-semibold px-2 py-0.5">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Honest Storage & Language Footer */}
        <div className="p-3 border-t border-cafe-border/70 space-y-2">
          {!collapsed && (
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] text-cafe-muted">Interface</span>
              <div className="inline-flex rounded-lg border border-cafe-border bg-cafe-bg p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => updateProfile({ language: 'en' })}
                  className={`px-2 py-0.5 rounded-md font-medium ${
                    lang === 'en' ? 'bg-white text-cafe-coffee shadow-2xs' : 'text-cafe-muted'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => updateProfile({ language: 'zh' })}
                  className={`px-2 py-0.5 rounded-md font-medium ${
                    lang === 'zh' ? 'bg-white text-cafe-coffee shadow-2xs' : 'text-cafe-muted'
                  }`}
                >
                  中文
                </button>
              </div>
            </div>
          )}

          <Link
            href="/auth"
            className="flex items-center gap-2.5 rounded-2xl bg-cafe-bg px-3 py-2 border border-cafe-border/80 hover:border-cafe-latte transition-colors"
            title={
              storageMode === 'supabase'
                ? `Cloud Synced (${supabaseUser?.email ?? 'Supabase'})`
                : 'Local Café Mode (Saved in browser IndexedDB · Click for Supabase Sync)'
            }
          >
            {storageMode === 'supabase' ? (
              <Cloud className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <Database className="w-4 h-4 text-cafe-latte shrink-0" />
            )}
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-cafe-text truncate">
                  {storageMode === 'supabase'
                    ? tText(lang, 'Supabase Cloud Active', '云端同步已开启')
                    : tText(lang, 'Local Café Mode', '本地持久化模式')}
                </span>
                <span className="block text-[10px] text-cafe-muted truncate">
                  {storageMode === 'supabase'
                    ? supabaseUser?.email
                    : tText(lang, 'Saved on this device · Setup Sync', '保存在本机 · 配置云同步')}
                </span>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {/* ==================== MOBILE TOP BAR ==================== */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white/90 backdrop-blur-md border-b border-cafe-border no-print">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cafe-coffee text-cafe-vanilla flex items-center justify-center">
            <Coffee className="w-4 h-4" />
          </div>
          <div>
            <span className="block font-serif text-lg font-bold text-cafe-text leading-none">
              My Shake Lab
            </span>
            <span className="block text-[10px] text-cafe-muted">
              {storageMode === 'supabase' ? 'Cloud Synced' : 'Local Café Mode'}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateProfile({ language: lang === 'en' ? 'zh' : 'en' })}
            className="px-2.5 py-1.5 rounded-xl border border-cafe-border bg-cafe-bg text-xs font-semibold text-cafe-coffee"
          >
            {lang === 'en' ? '中文' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => openLogModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cafe-coffee text-white px-3.5 py-1.5 text-xs font-semibold shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tText(lang, 'Log Shake', '记录奶昔')}</span>
          </button>
        </div>
      </header>

      {/* ==================== MAIN CONTENT AREA ==================== */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-10">
        {!isHydrated ? (
          <div className="max-w-7xl mx-auto p-6 space-y-6 animate-pulse">
            <div className="h-10 w-64 rounded-2xl bg-cafe-border/60" />
            <div className="h-72 rounded-3xl bg-white border border-cafe-border" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-3xl bg-white border border-cafe-border"
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            {children}
          </div>
        )}
      </main>

      {/* ==================== MOBILE BOTTOM NAVIGATION ==================== */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-cafe-border px-2 py-1.5 flex items-center justify-around no-print"
      >
        {[
          { href: '/', label: tText(lang, 'Home', '首页'), Icon: Home },
          { href: '/recipes', label: tText(lang, 'Recipes', '食谱'), Icon: BookOpen },
          { href: '/builder', label: tText(lang, 'Create', '调配'), Icon: FlaskConical },
          { href: '/journal', label: tText(lang, 'Journal', '手帐'), Icon: NotebookPen },
        ].map((tab) => {
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center py-1 px-3 rounded-2xl min-w-[60px] ${
                active ? 'text-cafe-coffee font-semibold' : 'text-cafe-muted'
              }`}
            >
              <tab.Icon className="w-5 h-5" />
              <span className="text-[11px] mt-0.5">{tab.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`relative flex flex-col items-center justify-center py-1 px-3 rounded-2xl min-w-[60px] ${
            ['/planner', '/pantry', '/shopping-list', '/analytics', '/settings', '/auth'].some(
              (p) => pathname.startsWith(p)
            )
              ? 'text-cafe-coffee font-semibold'
              : 'text-cafe-muted'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">{tText(lang, 'More', '更多')}</span>
          {unpurchasedCount > 0 && (
            <span className="absolute top-0.5 right-2.5 w-2 h-2 rounded-full bg-cafe-coffee" />
          )}
        </button>
      </nav>

      {/* Mobile "More" Drawer */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white border-t border-cafe-border p-5 space-y-3 animate-cafe-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-cafe-border">
              <span className="font-serif text-xl font-semibold text-cafe-text">
                {tText(lang, 'More Café Sections', '更多功能')}
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="p-1.5 rounded-full text-cafe-muted hover:bg-cafe-bg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {navItems.slice(4).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-2xl border p-3.5 text-sm font-medium ${
                    isActive(item.href)
                      ? 'bg-cafe-vanilla/70 border-cafe-latte text-cafe-coffee font-semibold'
                      : 'bg-cafe-bg/70 border-cafe-border text-cafe-text'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <item.Icon className="w-4 h-4 text-cafe-coffee" />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-cafe-coffee text-white text-xs px-2 py-0.5">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ))}
              <Link
                href="/auth"
                className="col-span-2 flex items-center justify-between rounded-2xl border border-cafe-border bg-[#FCF9F5] p-3.5 text-sm font-medium"
              >
                <div className="flex items-center gap-2.5">
                  <Database className="w-4 h-4 text-cafe-latte" />
                  <span>
                    {storageMode === 'supabase'
                      ? 'Supabase Cloud Account'
                      : 'Local Café Mode & Supabase Setup'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-cafe-muted" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ==================== GLOBAL LOG A SHAKE MODAL ==================== */}
      <LogShakeModal />

      {/* ==================== TOAST NOTIFICATIONS ==================== */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-[90] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-cafe-hover border animate-cafe-in ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : toast.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-cafe-coffee border-cafe-coffee text-white'
            }`}
          >
            <span>{toast.title}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="opacity-75 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
