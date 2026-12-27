import React, { useState, useMemo, useCallback } from 'react';
import { Transaction, WalletType } from '../types';
import { calculateAnnualSummary } from '../data/mockData';
import { ComparisonBarChart } from './ComparisonBarChart';
import { DonutChart } from './DonutChart';
import {
  SlidingPillTabs,
  AnimatedNumber,
  type SlidingPillOption,
} from './SlidingPillTabs';
import { useI18n } from '../lib/i18n';
import { useInView } from '../lib/motion';
import {
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Wallet,
  Filter,
  Table as TableIcon,
  Percent,
  PieChart,
} from 'lucide-react';

interface AnnualDashboardTabProps {
  transactions: Transaction[];
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

export const AnnualDashboardTab: React.FC<AnnualDashboardTabProps> = React.memo(({
  transactions,
}) => {
  const { language, t } = useI18n();
  const locale = language === 'th' ? 'th-TH' : 'en-US';

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [walletFilter, setWalletFilter] = useState<'all' | WalletType>('all');

  const annualData = useMemo(
    () => calculateAnnualSummary(transactions, selectedYear),
    [transactions, selectedYear]
  );

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([
      currentYear - 2,
      currentYear - 1,
      currentYear,
      currentYear + 1,
      selectedYear,
    ]);
    transactions.forEach((tx) => {
      const y = Number(tx.date.split('-')[0]);
      if (y && !Number.isNaN(y)) {
        yearSet.add(y);
      }
    });
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [transactions, currentYear, selectedYear]);

  // Filter months & category data based on walletFilter
  const displayedMonths =
    walletFilter === 'all'
      ? annualData.months
      : annualData.byWallet[walletFilter].months;

  const displayedExpenseByCategory =
    walletFilter === 'all'
      ? annualData.expenseByCategory
      : annualData.byWallet[walletFilter].expenseByCategory;

  const displayedIncomeByCategory =
    walletFilter === 'all'
      ? annualData.incomeByCategory
      : annualData.byWallet[walletFilter].incomeByCategory;

  const sortedExpenseCategories = useMemo(
    () =>
      Object.entries(displayedExpenseByCategory)
        .filter(([, amount]) => amount > 0)
        .sort((a, b) => b[1] - a[1]),
    [displayedExpenseByCategory]
  );

  const totalIncome =
    walletFilter === 'all'
      ? annualData.totalIncome
      : annualData.byWallet[walletFilter].totalIncome;

  const totalExpense =
    walletFilter === 'all'
      ? annualData.totalExpense
      : annualData.byWallet[walletFilter].totalExpense;

  const netBalance =
    walletFilter === 'all'
      ? annualData.netBalance
      : annualData.byWallet[walletFilter].netBalance;

  const savingsRate =
    totalIncome > 0 ? Math.max(0, (netBalance / totalIncome) * 100) : 0;

  const filterLabel =
    walletFilter === 'all'
      ? t('annual.allWalletsLong')
      : t(`wallets.${walletFilter}`);

  const yearDisplay =
    language === 'th'
      ? `พ.ศ. ${selectedYear + 543} (${selectedYear})`
      : `${selectedYear}`;

  const yearShortDisplay =
    language === 'th' ? `พ.ศ. ${selectedYear + 543}` : `${selectedYear}`;

  const filterKey = `${selectedYear}-${walletFilter}`;

  const walletOptions = useMemo<SlidingPillOption<'all' | WalletType>[]>(
    () => [
      {
        id: 'all',
        label: t('annual.allWallets'),
        activeClassName:
          'bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 shadow-sm',
      },
      {
        id: 'SCB',
        label: 'SCB',
        icon: <span aria-hidden="true">🟣</span>,
        activeClassName:
          'bg-purple-100 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-700 shadow-sm',
      },
      {
        id: 'K+',
        label: 'K+',
        icon: <span aria-hidden="true">🟢</span>,
        activeClassName:
          'bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-700 shadow-sm',
      },
      {
        id: 'BAAC',
        label: 'BAAC',
        icon: <span aria-hidden="true">🔵</span>,
        activeClassName:
          'bg-sky-100 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-700 shadow-sm',
      },
      {
        id: 'เงินสด',
        label: language === 'th' ? 'เงินสด' : 'Cash',
        icon: <span aria-hidden="true">🟡</span>,
        activeClassName:
          'bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-700 shadow-sm',
      },
    ],
    [t, language]
  );

  const staggerStyle = (index: number): React.CSSProperties =>
    ({ '--stagger-index': index } as React.CSSProperties);

  const formatCurrency2 = useCallback(
    (v: number) =>
      `฿${v.toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    [locale]
  );

  const formatSignedCurrency2 = useCallback(
    (v: number) =>
      `${v >= 0 ? '+' : '-'}฿${Math.abs(v).toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    [locale]
  );

  const formatPercent = useCallback((v: number) => `${v.toFixed(1)}%`, []);

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Top Controller Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
              <span>{t('annual.title')}</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700">
                {yearDisplay}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('annual.subtitle')}
            </p>
          </div>
        </div>

        {/* Year Selector */}
        <div className="flex items-center gap-2">
          <label htmlFor="annual-year-select" className="text-xs text-slate-400 dark:text-slate-500">
            {t('annual.selectYear')}
          </label>
          <select
            id="annual-year-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label={t('annual.selectYear')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer ${FOCUS_RING}`}
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {language === 'th' ? `พ.ศ. ${yr + 543} (${yr})` : `${yr}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Wallet Filter Buttons / Sliding Pill */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold px-2 flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          {t('annual.viewLabel')}
        </span>

        <SlidingPillTabs
          options={walletOptions}
          value={walletFilter}
          onChange={setWalletFilter}
          role="group"
          ariaLabel={t('annual.viewLabel')}
          containerClassName="flex flex-wrap items-center gap-1"
          pillClassName="rounded-lg"
          buttonClassName={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 chip-press flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
          activeTextClassName="text-slate-900 dark:text-slate-100"
          inactiveTextClassName="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        />
      </div>

      {/* Filtered annual content */}
      <div key={filterKey} className="space-y-5 animate-content-enter">
        {/* 4 Annual Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Total Income */}
          <div
            style={staggerStyle(0)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('annual.totalIncome')}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              <AnimatedNumber
                value={totalIncome}
                format={formatCurrency2}
                triggerKey={filterKey}
              />
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-500" aria-hidden="true" />
              <span>{t('annual.across12Months')}</span>
            </div>
          </div>

          {/* Total Expense */}
          <div
            style={staggerStyle(1)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('annual.totalExpense')}
              </span>
              <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
              <AnimatedNumber
                value={totalExpense}
                format={formatCurrency2}
                triggerKey={filterKey}
              />
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-rose-500" aria-hidden="true" />
              <span>{t('annual.across12Months')}</span>
            </div>
          </div>

          {/* Accumulated Net Balance */}
          <div
            style={staggerStyle(2)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('annual.netBalance')}
              </span>
              <Wallet className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold ${
                netBalance >= 0
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              <AnimatedNumber
                value={netBalance}
                format={formatSignedCurrency2}
                triggerKey={filterKey}
              />
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {netBalance >= 0 ? t('annual.netSavingsHint') : t('annual.overspentHint')}
            </div>
          </div>

          {/* Savings Rate */}
          <div
            style={staggerStyle(3)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('annual.savingsRate')}
              </span>
              <Percent className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100">
              <AnimatedNumber
                value={savingsRate}
                format={formatPercent}
                triggerKey={filterKey}
              />
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {t('annual.savingsRateHint')}
            </div>
          </div>
        </div>

        {/* Comparison Double Bar Chart */}
        <ComparisonBarChart
          months={displayedMonths}
          filterLabel={filterLabel}
          className="animate-stagger-card"
          style={staggerStyle(4)}
        />

        {/* Annual Category Breakdown Section */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DonutChart
              title={t('annual.expenseByCategory')}
              data={displayedExpenseByCategory}
              type="expense"
              emptyMessage={t('annual.emptyYearExpense', { year: yearShortDisplay })}
              className="animate-stagger-card"
              style={staggerStyle(5)}
            />

            <DonutChart
              title={t('annual.incomeByCategory')}
              data={displayedIncomeByCategory}
              type="income"
              emptyMessage={t('annual.emptyYearIncome', { year: yearShortDisplay })}
              className="animate-stagger-card"
              style={staggerStyle(6)}
            />
          </div>

          {/* Detailed Annual Expense by Category Ranking (Scroll-triggered Progress Bars) */}
          {sortedExpenseCategories.length > 0 && (
            <AnnualCategoryRankingCard
              categories={sortedExpenseCategories}
              totalExpense={totalExpense}
              locale={locale}
              title={t('annual.categoryRankingTitle', { year: yearShortDisplay })}
              viewLabel={t('annual.viewLabel')}
              filterLabel={filterLabel}
              formatMonthlyAvg={(monthlyAvg) =>
                t('annual.monthlyAvg', {
                  amount: monthlyAvg.toLocaleString(locale, {
                    maximumFractionDigits: 0,
                  }),
                })
              }
              staggerIndex={7}
            />
          )}
        </div>

        {/* 12-Month Detailed Data Table */}
        <div
          style={staggerStyle(8)}
          className="animate-stagger-card bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm overflow-hidden transition-colors"
        >
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
              <TableIcon className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
              {t('annual.tableTitle', { year: selectedYear })}
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {t('annual.viewLabel')}{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {filterLabel}
              </span>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto -mx-5 sm:mx-0">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 font-semibold">{t('annual.colMonth')}</th>
                <th className="py-2.5 px-4 font-semibold text-right text-emerald-700 dark:text-emerald-400">
                  {t('annual.colIncome')}
                </th>
                <th className="py-2.5 px-4 font-semibold text-right text-rose-700 dark:text-rose-400">
                  {t('annual.colExpense')}
                </th>
                <th className="py-2.5 px-4 font-semibold text-right text-slate-900 dark:text-slate-100">
                  {t('annual.colBalance')}
                </th>
                <th className="py-2.5 px-4 font-semibold text-center">
                  {t('annual.colStatus')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayedMonths.map((m) => {
                const isPositive = m.net >= 0;
                return (
                  <tr
                    key={m.month}
                    className="hover-table-row"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                      {t(`months.${m.month}`)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-medium text-emerald-600 dark:text-emerald-400">
                      ฿{m.income.toLocaleString(locale, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-4 text-right font-medium text-rose-600 dark:text-rose-400">
                      ฿{m.expense.toLocaleString(locale, { minimumFractionDigits: 2 })}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-bold ${
                        isPositive
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isPositive ? '+' : ''}฿
                      {m.net.toLocaleString(locale, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          isPositive
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                        }`}
                      >
                        {isPositive
                          ? t('annual.statusSurplus')
                          : t('annual.statusDeficit')}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {/* Total Row */}
            <tfoot>
              <tr className="bg-slate-50 dark:bg-slate-800/70 font-bold text-slate-900 dark:text-slate-100 border-t-2 border-slate-200 dark:border-slate-700">
                <td className="py-3 px-4">{t('annual.totalRow')}</td>
                <td className="py-3 px-4 text-right text-emerald-700 dark:text-emerald-400">
                  ฿{totalIncome.toLocaleString(locale, { minimumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-4 text-right text-rose-700 dark:text-rose-400">
                  ฿{totalExpense.toLocaleString(locale, { minimumFractionDigits: 2 })}
                </td>
                <td
                  className={`py-3 px-4 text-right ${
                    netBalance >= 0
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {netBalance >= 0 ? '+' : ''}฿
                  {netBalance.toLocaleString(locale, { minimumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                    {t('annual.savedPercent', { rate: savingsRate.toFixed(1) })}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      </div>
    </div>
  );
});

AnnualDashboardTab.displayName = 'AnnualDashboardTab';

interface AnnualCategoryRankingCardProps {
  categories: [string, number][];
  totalExpense: number;
  locale: string;
  title: string;
  viewLabel: string;
  filterLabel: string;
  formatMonthlyAvg: (amount: number) => string;
  staggerIndex: number;
}

const AnnualCategoryRankingCard: React.FC<AnnualCategoryRankingCardProps> = ({
  categories,
  totalExpense,
  locale,
  title,
  viewLabel,
  filterLabel,
  formatMonthlyAvg,
  staggerIndex,
}) => {
  const { ref, isInView } = useInView<HTMLDivElement>({ threshold: 0.15 });

  return (
    <div
      ref={ref}
      style={{ '--stagger-index': staggerIndex } as React.CSSProperties}
      className="animate-stagger-card bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
            <PieChart className="w-4 h-4 text-rose-500" aria-hidden="true" />
            {title}
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {viewLabel}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {filterLabel}
            </span>{' '}
            • ({categories.length})
          </p>
        </div>
        <div className="text-sm font-bold text-rose-600 dark:text-rose-400">
          ฿{totalExpense.toLocaleString(locale, { minimumFractionDigits: 2 })}
        </div>
      </div>

      <div className="space-y-3">
        {categories.map(([category, amount], idx) => {
          const percent = totalExpense > 0 ? (amount / totalExpense) * 100 : 0;
          const monthlyAvg = amount / 12;

          return (
            <div key={category} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {category}
                  </span>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 text-right">
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                    {formatMonthlyAvg(monthlyAvg)}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium w-12 text-right">
                    {percent.toFixed(1)}%
                  </span>
                  <span className="font-bold text-rose-600 dark:text-rose-400 min-w-[90px] text-right">
                    ฿{amount.toLocaleString(locale, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full progress-fill-x"
                  data-in-view={isInView ? 'true' : 'false'}
                  style={{
                    width: `${Math.min(percent, 100)}%`,
                    transitionDelay: `${Math.min(idx, 10) * 45}ms`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
