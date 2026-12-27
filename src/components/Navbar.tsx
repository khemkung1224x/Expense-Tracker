import React, { useMemo } from 'react';
import {
  FileSpreadsheet,
  PlusCircle,
  BarChart3,
  CalendarRange,
  Wallet,
  RotateCw,
  Sun,
  Moon,
  Languages,
} from 'lucide-react';
import { useTheme } from '../lib/theme';
import { useI18n } from '../lib/i18n';
import { SlidingPillTabs, type SlidingPillOption } from './SlidingPillTabs';

export type TabType = 'entry' | 'monthly' | 'annual';

interface NavbarProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  onOpenSheetsModal: () => void;
  hasSheetsConfigured: boolean;
  onRefreshData: () => Promise<void>;
  isSyncing: boolean;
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
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useI18n();

  const desktopNavOptions: SlidingPillOption<TabType>[] = useMemo(
    () => [
      {
        id: 'entry',
        label: t('nav.entry'),
        icon: (
          <PlusCircle
            className={`w-4 h-4 transition-colors duration-200 ${
              activeTab === 'entry'
                ? 'text-slate-900 dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
        ),
      },
      {
        id: 'monthly',
        label: t('nav.monthly'),
        icon: (
          <BarChart3
            className={`w-4 h-4 transition-colors duration-200 ${
              activeTab === 'monthly'
                ? 'text-slate-900 dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
        ),
      },
      {
        id: 'annual',
        label: t('nav.annual'),
        icon: (
          <CalendarRange
            className={`w-4 h-4 transition-colors duration-200 ${
              activeTab === 'annual'
                ? 'text-slate-900 dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
        ),
      },
    ],
    [activeTab, t]
  );

  const mobileNavOptions: SlidingPillOption<TabType>[] = useMemo(
    () => [
      {
        id: 'entry',
        label: <span className="text-[11px] leading-tight truncate max-w-full block">{t('nav.entry')}</span>,
        icon: (
          <PlusCircle
            className={`w-5 h-5 mb-0.5 transition-transform duration-200 ${
              activeTab === 'entry'
                ? 'text-slate-900 dark:text-emerald-400 scale-105'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
        ),
      },
      {
        id: 'monthly',
        label: <span className="text-[11px] leading-tight truncate max-w-full block">{t('nav.monthly')}</span>,
        icon: (
          <BarChart3
            className={`w-5 h-5 mb-0.5 transition-transform duration-200 ${
              activeTab === 'monthly'
                ? 'text-slate-900 dark:text-emerald-400 scale-105'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
        ),
      },
      {
        id: 'annual',
        label: <span className="text-[11px] leading-tight truncate max-w-full block">{t('nav.annual')}</span>,
        icon: (
          <CalendarRange
            className={`w-5 h-5 mb-0.5 transition-transform duration-200 ${
              activeTab === 'annual'
                ? 'text-slate-900 dark:text-emerald-400 scale-105'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
        ),
      },
    ],
    [activeTab, t]
  );

  return (
    <>
      {/* Desktop & Tablet Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Logo / Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shadow-sm flex-shrink-0 border border-transparent dark:border-slate-700 transition-transform duration-200 hover:scale-105">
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
          <SlidingPillTabs<TabType>
            options={desktopNavOptions}
            value={activeTab}
            onChange={onChangeTab}
            role="tablist"
            ariaLabel="Primary navigation"
            containerClassName="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700/80"
            pillClassName="rounded-lg bg-white dark:bg-slate-900 shadow-sm border border-slate-200/60 dark:border-slate-700"
            buttonClassName={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors duration-200 cursor-pointer chip-press ${FOCUS_RING}`}
            activeTextClassName="text-slate-900 dark:text-slate-100"
            inactiveTextClassName="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          />

          {/* Right Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {/* Language Toggle (TH / EN) */}
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={t('nav.languageTooltip')}
              aria-pressed={language === 'en'}
              title={t('nav.languageTooltip')}
              className={`min-h-[40px] min-w-[40px] px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all duration-200 cursor-pointer border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-sm shadow-xs active:scale-95 ${FOCUS_RING}`}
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
              className={`min-h-[40px] min-w-[40px] p-2 rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-sm shadow-xs active:scale-95 ${FOCUS_RING}`}
            >
              {isDark ? (
                <Sun className="w-4 h-4 transition-transform duration-300 rotate-0" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600 transition-transform duration-300 rotate-0" aria-hidden="true" />
              )}
            </button>

            {/* Manual Sync / Refresh Button */}
            <button
              type="button"
              onClick={onRefreshData}
              disabled={isSyncing}
              aria-label={t('nav.refreshTooltip')}
              title={t('nav.refreshTooltip')}
              className={`min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-sm shadow-xs disabled:opacity-60 active:scale-95 ${FOCUS_RING}`}
            >
              <RotateCw
                className={`w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-600 dark:text-slate-300 ${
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
              className={`min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer border active:scale-95 ${FOCUS_RING} ${
                hasSheetsConfigured
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-sm shadow-xs'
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
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 px-2 pt-1.5 pb-safe shadow-lg">
        <SlidingPillTabs<TabType>
          options={mobileNavOptions}
          value={activeTab}
          onChange={onChangeTab}
          role="tablist"
          ariaLabel="Mobile navigation"
          containerClassName="flex items-center justify-around w-full"
          pillClassName="rounded-xl bg-slate-100/90 dark:bg-slate-800/90"
          buttonClassName={`min-h-[44px] flex-1 max-w-[120px] flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-colors duration-200 cursor-pointer chip-press ${FOCUS_RING}`}
          activeTextClassName="text-slate-900 dark:text-emerald-400 font-bold"
          inactiveTextClassName="text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200"
        />
      </div>
    </>
  );
});

Navbar.displayName = 'Navbar';
