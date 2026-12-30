import React from 'react';
import {
  BookOpen,
  FileText,
  Headphones,
  Layers,
  LayoutDashboard,
  Moon,
  PenTool,
  Settings,
  Sun,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { resolveEffectiveTheme } from '../../lib/theme';
import { getQueueCounts } from '../../lib/srs';
import type { NavSection } from '../../types';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Обзор', shortLabel: 'Обзор', icon: LayoutDashboard },
  { id: 'vocabulary', label: 'Словарь SRS', shortLabel: 'Словарь', icon: Layers },
  { id: 'grammar', label: 'Грамматика', shortLabel: 'Грамм.', icon: BookOpen },
  { id: 'listening', label: 'Аудирование', shortLabel: 'Слух', icon: Headphones },
  { id: 'writing', label: 'Письмо', shortLabel: 'Письмо', icon: PenTool },
  { id: 'reading', label: 'Чтение', shortLabel: 'Чтение', icon: FileText },
];

interface AppShellProps {
  onStartWarmup: () => void;
  children: React.ReactNode;
}

export function AppShell({ onStartWarmup, children }: AppShellProps) {
  const { state, activeSection, setActiveSection, allVocab, quickToggleTheme, toast } = useApp();

  const effectiveTheme = resolveEffectiveTheme(state.settings.theme);
  const queueCounts = getQueueCounts(allVocab, state.srs, state.settings.leechThreshold);

  return (
    <div className="min-h-dvh bg-[var(--surface-bg)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-lg"
      >
        Перейти к основному содержимому
      </a>

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-zinc-200/90 bg-white/95 backdrop-blur dark:border-zinc-800/90 dark:bg-[#111318]/95 lg:flex">
        <div className="flex h-14 items-center justify-between border-b border-zinc-200/80 px-4 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
              <span lang="ko">한</span>
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight">Hanbada</span>
              <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">TOPIK I–II · 1–5 гып</span>
            </span>
          </button>

          <button
            type="button"
            onClick={quickToggleTheme}
            aria-label={effectiveTheme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            title={effectiveTheme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {effectiveTheme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={onStartWarmup}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 active:scale-[0.99]"
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Быстрый разогрев (5 мин)</span>
          </button>
        </div>

        <nav aria-label="Основная навигация" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800/90 dark:text-white'
                    : 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400 dark:text-zinc-500'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'vocabulary' && queueCounts.dueCount > 0 && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    {queueCounts.dueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-zinc-200/80 p-2.5 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => setActiveSection('settings')}
            aria-current={activeSection === 'settings' ? 'page' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              activeSection === 'settings'
                ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800/90 dark:text-white'
                : 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100'
            }`}
          >
            <Settings className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            <span>Настройки и JSON</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200/80 bg-white/90 px-4 backdrop-blur dark:border-zinc-800/80 dark:bg-[#111318]/90 lg:hidden">
        <button
          type="button"
          onClick={() => setActiveSection('dashboard')}
          className="flex items-center gap-2"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
            <span lang="ko">한</span>
          </span>
          <span className="text-sm font-semibold tracking-tight">Hanbada</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onStartWarmup}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-xs font-semibold text-white"
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>5 мин</span>
          </button>
          <button
            type="button"
            onClick={quickToggleTheme}
            aria-label={effectiveTheme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {effectiveTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('settings')}
            aria-label="Настройки и экспорт"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
              activeSection === 'settings'
                ? 'bg-zinc-100 text-indigo-600 dark:bg-zinc-800 dark:text-indigo-400'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="min-h-dvh pb-32 lg:pb-10 lg:pl-60">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Мобильная навигация"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800/90 dark:bg-[#111318]/95 lg:hidden"
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium transition ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Centralized accessible live-region toast */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 lg:bottom-5"
      >
        {toast && (
          <div
            className={`pointer-events-auto rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg backdrop-blur ${
              toast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-100'
                : toast.tone === 'error'
                ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-800 dark:bg-rose-950/95 dark:text-rose-100'
                : 'border-zinc-200 bg-white/95 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-100'
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>
    </div>
  );
}
