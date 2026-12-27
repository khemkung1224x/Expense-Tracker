import React from 'react';
import {
  FileSpreadsheet,
  PlusCircle,
  BarChart3,
  CalendarRange,
  Wallet,
  RotateCw,
  Sun,
  Moon,
  Undo2,
  Redo2,
  Languages,
} from 'lucide-react';
import { useTheme } from '../lib/theme';
import { useI18n } from '../lib/i18n';

export type TabType = 'entry' | 'monthly' | 'annual';

interface NavbarProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  onOpenSheetsModal: () => void;
  hasSheetsConfigured: boolean;
  onRefreshData: () => Promise<void>;
  isSyncing: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

export const Navbar: React.FC<NavbarProps> = React.memo(({
  activeTab,
  onChangeTab,
  onOpenSheetsModal,
  hasSheetsConfigured,
  onRefreshData,
  isSyncing,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useI18n();

  const navItems: { id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    {
      id: 'entry',
      label: t('nav.entry'),
      icon: PlusCircle,
    },
    {
      id: 'monthly',
      label: t('nav.monthly'),
      icon: BarChart3,
    },
    {
      id: 'annual',
      label: t('nav.annual'),
      icon: CalendarRange,
    },
  ];

  return (
    <>
      {/* Desktop & Tablet Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Logo / Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shadow-sm flex-shrink-0 border border-transparent dark:border-slate-700">
              <Wallet className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm sm:text-lg text-slate-900 dark:text-slate-100 tracking-tight leading-tight truncate">
                  {t('common.appTitle')}
                </h1>
                {hasSheetsConfigured && (
                  <span className="hidden lg:inline-block text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold whitespace-nowrap">
                    {t('nav.sheetsLive')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden lg:block font-normal truncate">
                {t('common.appSubtitle')}
              </p>
            </div>
          </div>

          {/* Center Navigation Tabs (Desktop) */}
          <nav
            role="tablist"
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700/80"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChangeTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${FOCUS_RING} ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200/60 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isActive
                        ? 'text-slate-900 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {/* Undo / Redo Group */}
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-0.5 shadow-sm">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label={t('common.undo')}
                title={`${t('common.undo')} (Ctrl+Z)`}
                className={`p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label={t('common.redo')}
                title={`${t('common.redo')} (Ctrl+Y)`}
                className={`p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Language Toggle (TH / EN) */}
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={t('nav.languageTooltip')}
              aria-pressed={language === 'en'}
              title={t('nav.languageTooltip')}
              className={`px-2 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm active:scale-95 ${FOCUS_RING}`}
            >
              <Languages className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>{language === 'th' ? 'TH' : 'EN'}</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? t('common.lightMode') : t('common.darkMode')}
              aria-pressed={isDark}
              title={t('nav.themeTooltip')}
              className={`p-2 rounded-xl transition-all cursor-pointer border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm active:scale-95 ${FOCUS_RING}`}
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
              )}
            </button>

            {/* Manual Sync / Refresh Button */}
            <button
              type="button"
              onClick={onRefreshData}
              disabled={isSyncing}
              aria-label={t('nav.refreshTooltip')}
              title={t('nav.refreshTooltip')}
              className={`px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm disabled:opacity-60 active:scale-95 ${FOCUS_RING}`}
            >
              <RotateCw
                className={`w-3.5 h-3.5 text-slate-600 dark:text-slate-300 ${
                  isSyncing ? 'animate-spin text-emerald-600 dark:text-emerald-400' : ''
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline text-xs">
                {isSyncing ? t('common.syncing') : t('common.refresh')}
              </span>
            </button>

            {/* Google Sheets Modal Button */}
            <button
              type="button"
              onClick={onOpenSheetsModal}
              aria-label={t('nav.sheetsTooltip')}
              title={t('nav.sheetsTooltip')}
              className={`px-2 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${FOCUS_RING} ${
                hasSheetsConfigured
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span className="hidden lg:inline">
                {hasSheetsConfigured ? t('nav.googleSheets') : t('nav.setupSheets')}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        role="tablist"
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-around shadow-lg"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all cursor-pointer ${FOCUS_RING} ${
                isActive
                  ? 'text-slate-900 dark:text-emerald-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400 font-medium'
              }`}
            >
              <Icon
                className={`w-5 h-5 mb-0.5 ${
                  isActive
                    ? 'text-slate-900 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              <span className="text-[11px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
});

Navbar.displayName = 'Navbar';
