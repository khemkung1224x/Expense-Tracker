import React, { useState, useMemo, useCallback } from 'react';
import {
  Transaction,
  WalletType,
  WALLET_CONFIG,
} from '../types';
import { calculateMonthlySummary } from '../data/mockData';
import { DonutChart } from './DonutChart';
import { AnimatedNumber } from './SlidingPillTabs';
import { useI18n } from '../lib/i18n';
import { useInView } from '../lib/motion';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  PieChart,
  Trash2,
} from 'lucide-react';

interface MonthlyDashboardTabProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export const MonthlyDashboardTab: React.FC<MonthlyDashboardTabProps> = React.memo(({
  transactions,
  onDeleteTransaction,
}) => {
  const { language, t } = useI18n();
  const locale = language === 'th' ? 'th-TH' : 'en-US';

  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const [{ month: selectedMonth, year: selectedYear }, setPeriod] = useState<{
    month: number;
    year: number;
  }>(() => ({
    month: currentDate.getMonth() + 1,
    year: currentYear,
  }));
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([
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

  // Month navigation
  const handlePrevMonth = useCallback(() => {
    setPeriod((prev) =>
      prev.month === 1
        ? { month: 12, year: prev.year - 1 }
        : { month: prev.month - 1, year: prev.year }
    );
  }, []);

  const handleNextMonth = useCallback(() => {
    setPeriod((prev) =>
      prev.month === 12
        ? { month: 1, year: prev.year + 1 }
        : { month: prev.month + 1, year: prev.year }
    );
  }, []);

  // Calculate monthly summary
  const summary = useMemo(
    () => calculateMonthlySummary(transactions, selectedMonth, selectedYear),
    [transactions, selectedMonth, selectedYear]
  );

  // Month transactions
  const monthTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => {
          const [y, m] = tx.date.split('-').map(Number);
          return y === selectedYear && m === selectedMonth;
        })
        .filter((tx) => {
          if (filterCategory === 'all') return true;
          return tx.category === filterCategory;
        })
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [transactions, selectedMonth, selectedYear, filterCategory]
  );

  const allCategories = useMemo(
    () =>
      Object.keys({
        ...summary.incomeByCategory,
        ...summary.expenseByCategory,
      }),
    [summary.incomeByCategory, summary.expenseByCategory]
  );

  const monthName = t(`months.${selectedMonth}`);
  const formattedYear =
    language === 'th' ? `${selectedYear + 543}` : `${selectedYear}`;

  // Savings rate
  const savingsRate = useMemo(
    () =>
      summary.totalIncome > 0
        ? Math.max(0, (summary.netBalance / summary.totalIncome) * 100)
        : 0,
    [summary.totalIncome, summary.netBalance]
  );

  const walletsList: WalletType[] = ['SCB', 'K+', 'BAAC', 'เงินสด'];
  const periodKey = `${selectedYear}-${selectedMonth}`;

  const sortedExpenseCategories = useMemo(
    () =>
      Object.entries(summary.expenseByCategory)
        .filter(([, amount]) => amount > 0)
        .sort((a, b) => b[1] - a[1]),
    [summary.expenseByCategory]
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

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Month & Year Controller Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
            <Calendar className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
              <span>{t('monthly.title')}</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700">
                {monthName} {formattedYear}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('monthly.subtitle')}
            </p>
          </div>
        </div>

        {/* Month Selector Controls */}
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label={t('monthly.prevMonth')}
            title={t('monthly.prevMonth')}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors duration-150 chip-press cursor-pointer ${FOCUS_RING}`}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <select
            value={selectedMonth}
            onChange={(e) =>
              setPeriod((prev) => ({ ...prev, month: Number(e.target.value) }))
            }
            aria-label={t('annual.colMonth')}
            className={`min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer ${FOCUS_RING}`}
          >
            {MONTH_NUMBERS.map((m) => (
              <option key={m} value={m}>
                {t(`months.${m}`)}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) =>
              setPeriod((prev) => ({ ...prev, year: Number(e.target.value) }))
            }
            aria-label={t('annual.selectYear')}
            className={`min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer ${FOCUS_RING}`}
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {language === 'th' ? `พ.ศ. ${yr + 543}` : `${yr}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label={t('monthly.nextMonth')}
            title={t('monthly.nextMonth')}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors duration-150 chip-press cursor-pointer ${FOCUS_RING}`}
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Month-dependent dashboard content */}
      <div key={periodKey} className="space-y-5 animate-content-enter">
        {/* 3 Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Total Income */}
          <div
            style={staggerStyle(0)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('monthly.totalIncome')}
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              <AnimatedNumber
                value={summary.totalIncome}
                format={formatCurrency2}
                triggerKey={periodKey}
              />
            </div>
            <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-medium">
              <TrendingUp className="w-3 h-3 text-emerald-500" aria-hidden="true" />
              <span>
                {t('monthly.incomeCategoriesCount', {
                  count: Object.keys(summary.incomeByCategory).length,
                })}
              </span>
            </div>
          </div>

          {/* Total Expense */}
          <div
            style={staggerStyle(1)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('monthly.totalExpense')}
              </span>
              <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
              <AnimatedNumber
                value={summary.totalExpense}
                format={formatCurrency2}
                triggerKey={periodKey}
              />
            </div>
            <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-medium">
              <TrendingDown className="w-3 h-3 text-rose-500" aria-hidden="true" />
              <span>
                {t('monthly.expenseCategoriesCount', {
                  count: Object.keys(summary.expenseByCategory).length,
                })}
              </span>
            </div>
          </div>

          {/* Net Balance */}
          <div
            style={staggerStyle(2)}
            className="animate-stagger-card hover-card-lift bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t('monthly.netSavings')}
              </span>
              <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold ${
                summary.netBalance >= 0
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              <AnimatedNumber
                value={summary.netBalance}
                format={formatSignedCurrency2}
                triggerKey={periodKey}
              />
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              {t('monthly.savingsRate')}:{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {savingsRate.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

        {/* Two Donut Charts: Expense vs Income */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <DonutChart
            title={t('monthly.expenseByCategory')}
            data={summary.expenseByCategory}
            type="expense"
            emptyMessage={t('monthly.emptyExpense')}
            className="animate-stagger-card"
            style={staggerStyle(3)}
          />

          <DonutChart
            title={t('monthly.incomeByCategory')}
            data={summary.incomeByCategory}
            type="income"
            emptyMessage={t('monthly.emptyIncome')}
            className="animate-stagger-card"
            style={staggerStyle(4)}
          />
        </div>

        {/* Scroll-triggered Category Progress Bars */}
        {sortedExpenseCategories.length > 0 && (
          <MonthlyCategoryProgressCard
            categories={sortedExpenseCategories}
            totalExpense={summary.totalExpense}
            locale={locale}
            title={t('monthly.expenseByCategory')}
            staggerIndex={5}
          />
        )}

        {/* Wallet Breakdown Card */}
        <div
          style={staggerStyle(6)}
          className="animate-stagger-card bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm transition-colors"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
              {t('monthly.walletBreakdownTitle', { month: monthName })}
            </h3>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {t('monthly.walletsCount')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {walletsList.map((wKey, idx) => {
              const wData = summary.walletSummary[wKey] || {
                income: 0,
                expense: 0,
                balance: 0,
              };
              const cfg = WALLET_CONFIG[wKey];
              const balanceDigits = Number.isInteger(wData.balance) ? 0 : 2;
              const incomeDigits = Number.isInteger(wData.income) ? 0 : 2;
              const expenseDigits = Number.isInteger(wData.expense) ? 0 : 2;

              return (
                <div
                  key={wKey}
                  style={staggerStyle(idx)}
                  className={`animate-stagger-card hover-card-lift p-3.5 rounded-xl border ${cfg.bgLight} dark:bg-slate-800/60 ${cfg.border} dark:border-slate-700 transition-colors`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-xs flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                      <span aria-hidden="true">{cfg.icon}</span>
                      <span>{cfg.name}</span>
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        wData.balance >= 0
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                      }`}
                    >
                      {wData.balance >= 0
                        ? t('monthly.positiveStatus')
                        : t('monthly.negativeStatus')}
                    </span>
                  </div>

                  <div className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2">
                    <AnimatedNumber
                      value={wData.balance}
                      triggerKey={periodKey}
                      format={(v) =>
                        `${v >= 0 ? '+' : '-'}฿${Math.abs(v).toLocaleString(locale, {
                          maximumFractionDigits: balanceDigits,
                        })}`
                      }
                    />
                  </div>

                  <div className="text-[11px] space-y-1 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    <div className="flex justify-between">
                      <span>{t('monthly.incomeShort')}</span>
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        <AnimatedNumber
                          value={wData.income}
                          triggerKey={periodKey}
                          format={(v) =>
                            `+฿${v.toLocaleString(locale, {
                              maximumFractionDigits: incomeDigits,
                            })}`
                          }
                        />
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t('monthly.expenseShort')}</span>
                      <span className="font-medium text-rose-700 dark:text-rose-400">
                        <AnimatedNumber
                          value={wData.expense}
                          triggerKey={periodKey}
                          format={(v) =>
                            `-฿${v.toLocaleString(locale, {
                              maximumFractionDigits: expenseDigits,
                            })}`
                          }
                        />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Transactions in Selected Month */}
        <div
          style={staggerStyle(7)}
          className="animate-stagger-card bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm transition-colors"
        >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
              <PieChart className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
              {t('monthly.allTransactionsTitle', {
                month: monthName,
                count: monthTransactions.length,
              })}
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {t('monthly.allTransactionsSubtitle')}
            </p>
          </div>

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label={t('monthly.allCategories')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 ${FOCUS_RING}`}
          >
            <option value="all">{t('monthly.allCategories')}</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {monthTransactions.length === 0 ? (
          <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs">
            {t('monthly.emptyMonth')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto pr-1">
            {monthTransactions.map((tx) => {
              const wCfg = WALLET_CONFIG[tx.wallet] || WALLET_CONFIG['เงินสด'];
              const isIncome = tx.type === 'income';

              return (
                <div
                  key={tx.id}
                  className="py-2.5 flex items-center justify-between gap-3 px-2 hover-table-row rounded-lg"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        isIncome ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                        <span>{tx.date}</span>
                        <span>•</span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {tx.category}
                        </span>
                        <span>•</span>
                        <span className={`px-1.5 py-0.2 rounded font-semibold text-[10px] ${wCfg.badgeBg}`}>
                          {wCfg.name}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <span
                      className={`text-xs sm:text-sm font-bold ${
                        isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isIncome ? '+' : '-'}฿
                      {tx.amount.toLocaleString(locale, {
                        minimumFractionDigits: 2,
                      })}
                    </span>

                    {deleteConfirmId === tx.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTransaction(tx.id);
                            setDeleteConfirmId(null);
                          }}
                          className={`px-2 py-0.5 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded font-medium cursor-pointer ${FOCUS_RING}`}
                        >
                          {t('common.confirm')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(null)}
                          className={`px-2 py-0.5 text-xs bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded cursor-pointer ${FOCUS_RING}`}
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(tx.id)}
                        title={t('common.delete')}
                        aria-label={`${t('common.delete')}: ${tx.title}`}
                        className={`text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer ${FOCUS_RING}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
});

MonthlyDashboardTab.displayName = 'MonthlyDashboardTab';

interface MonthlyCategoryProgressCardProps {
  categories: [string, number][];
  totalExpense: number;
  locale: string;
  title: string;
  staggerIndex: number;
}

const MonthlyCategoryProgressCard: React.FC<MonthlyCategoryProgressCardProps> = ({
  categories,
  totalExpense,
  locale,
  title,
  staggerIndex,
}) => {
  const { ref, isInView } = useInView<HTMLDivElement>({ threshold: 0.15 });

  return (
    <div
      ref={ref}
      style={{ '--stagger-index': staggerIndex } as React.CSSProperties}
      className="animate-stagger-card bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm transition-colors"
    >
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
          <PieChart className="w-4 h-4 text-rose-500" aria-hidden="true" />
          {title}
        </h3>
        <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
          ฿{totalExpense.toLocaleString(locale, { minimumFractionDigits: 2 })}
        </span>
      </div>

      <div className="space-y-3">
        {categories.map(([category, amount], idx) => {
          const percent = totalExpense > 0 ? (amount / totalExpense) * 100 : 0;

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
