import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Transaction, WALLET_CONFIG } from '../types';
import { useI18n } from '../lib/i18n';
import {
  CalendarDays,
  List,
  Trash2,
  X,
  ReceiptText,
} from 'lucide-react';

interface MonthlyCalendarSectionProps {
  year: number;
  month: number; // 1-12
  monthName: string;
  transactions: Transaction[];
  allCategories: string[];
  filterCategory: string;
  onFilterCategoryChange: (category: string) => void;
  onDeleteTransaction: (id: string) => void;
  staggerStyle?: React.CSSProperties;
}

interface DayBucket {
  items: Transaction[];
  income: number;
  expense: number;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

const WEEKDAY_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getLocalTodayKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export const MonthlyCalendarSection: React.FC<MonthlyCalendarSectionProps> = ({
  year,
  month,
  monthName,
  transactions,
  allCategories,
  filterCategory,
  onFilterCategoryChange,
  onDeleteTransaction,
  staggerStyle,
}) => {
  const { language, t } = useI18n();
  const locale = language === 'th' ? 'th-TH' : 'en-US';
  const todayKey = getLocalTodayKey();

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Group filtered month transactions by YYYY-MM-DD
  const transactionsByDate = useMemo(() => {
    const map = new Map<string, DayBucket>();
    for (const tx of transactions) {
      const existing = map.get(tx.date) || { items: [], income: 0, expense: 0 };
      existing.items.push(tx);
      if (tx.type === 'income') {
        existing.income += tx.amount;
      } else {
        existing.expense += tx.amount;
      }
      map.set(tx.date, existing);
    }
    return map;
  }, [transactions]);

  // Default selected date: latest day with transactions in this month (if any)
  const latestActiveDate = useMemo(() => {
    if (transactions.length === 0) return null;
    let latest = transactions[0].date;
    for (const tx of transactions) {
      if (tx.date > latest) {
        latest = tx.date;
      }
    }
    return latest;
  }, [transactions]);

  const [selectedDate, setSelectedDate] = useState<string | null>(
    () => latestActiveDate
  );

  // Keep selectedDate valid when switching month/year or when transactions load/filter
  useEffect(() => {
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
    setSelectedDate((prev) => {
      if (prev && prev.startsWith(monthPrefix)) {
        return prev;
      }
      return latestActiveDate;
    });
  }, [year, month, latestActiveDate]);

  // Build calendar cells (leading empty slots + days 1..N + trailing empty slots)
  const calendarCells = useMemo(() => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
    const cells: Array<{ day: number; dateKey: string } | null> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, dateKey: toDateKey(year, month, day) });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [year, month]);

  const formatCompactAmount = useCallback(
    (amount: number) => {
      if (amount >= 1_000_000) {
        return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
      }
      if (amount >= 100_000) {
        return `${Math.round(amount / 1_000)}k`;
      }
      return amount.toLocaleString(locale, {
        maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      });
    },
    [locale]
  );

  const formatFullDate = useCallback(
    (dateKey: string) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      if (!y || !m || !d) return dateKey;
      const mName = t(`months.${m}`);
      if (language === 'th') {
        return `${d} ${mName} ${y + 543}`;
      }
      return `${mName} ${d}, ${y}`;
    },
    [language, t]
  );

  const handleSelectDay = useCallback((dateKey: string) => {
    setDeleteConfirmId(null);
    setSelectedDate((prev) => (prev === dateKey ? null : dateKey));
  }, []);

  const selectedDayData = selectedDate
    ? transactionsByDate.get(selectedDate) || { items: [], income: 0, expense: 0 }
    : null;

  const renderTransactionRow = (tx: Transaction, showDate: boolean) => {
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
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
              {showDate && (
                <>
                  <span>{tx.date}</span>
                  <span>•</span>
                </>
              )}
              <span className="text-slate-600 dark:text-slate-300">
                {tx.category}
              </span>
              <span>•</span>
              <span
                className={`px-1.5 py-0.2 rounded font-semibold text-[10px] ${wCfg.badgeBg}`}
              >
                {wCfg.name}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <span
            className={`text-xs sm:text-sm font-bold tabular-nums ${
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
  };

  return (
    <div
      style={staggerStyle}
      className="animate-stagger-card bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm transition-colors"
    >
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
            <CalendarDays
              className="w-4 h-4 text-slate-600 dark:text-slate-400"
              aria-hidden="true"
            />
            {t('monthly.allTransactionsTitle', {
              month: monthName,
              count: transactions.length,
            })}
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {viewMode === 'calendar'
              ? t('monthly.allTransactionsCalendarSubtitle')
              : t('monthly.allTransactionsSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div
            role="group"
            aria-label={t('annual.viewLabel')}
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              aria-pressed={viewMode === 'calendar'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${FOCUS_RING} ${
                viewMode === 'calendar'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('monthly.calendarView')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${FOCUS_RING} ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('monthly.listView')}</span>
            </button>
          </div>

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => onFilterCategoryChange(e.target.value)}
            aria-label={t('monthly.allCategories')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer ${FOCUS_RING}`}
          >
            <option value="all">{t('monthly.allCategories')}</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {viewMode === 'list' ? (
        transactions.length === 0 ? (
          <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs">
            {t('monthly.emptyMonth')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto pr-1">
            {transactions.map((tx) => renderTransactionRow(tx, true))}
          </div>
        )
      ) : (
        <div>
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
            {WEEKDAY_INDICES.map((dayIdx) => (
              <div
                key={dayIdx}
                className={`text-center text-[11px] sm:text-xs font-semibold py-1.5 ${
                  dayIdx === 0
                    ? 'text-rose-500 dark:text-rose-400'
                    : dayIdx === 6
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t(`weekdaysShort.${dayIdx}`)}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return (
                  <div
                    key={`empty-${idx}`}
                    aria-hidden="true"
                    className="min-h-[54px] sm:min-h-[78px] rounded-xl bg-slate-50/50 dark:bg-slate-800/20"
                  />
                );
              }

              const dayData = transactionsByDate.get(cell.dateKey);
              const hasTx = Boolean(dayData && dayData.items.length > 0);
              const isSelected = selectedDate === cell.dateKey;
              const isToday = cell.dateKey === todayKey;
              const itemCount = dayData?.items.length ?? 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => handleSelectDay(cell.dateKey)}
                  aria-pressed={isSelected}
                  aria-label={`${formatFullDate(cell.dateKey)} (${t('monthly.dayItemsCount', { count: itemCount })})`}
                  data-date={cell.dateKey}
                  className={`relative min-h-[54px] sm:min-h-[78px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all duration-150 cursor-pointer chip-press ${FOCUS_RING} ${
                    isSelected
                      ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50 ring-2 ring-emerald-500/30 dark:ring-emerald-400/30 shadow-xs'
                      : hasTx
                      ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-slate-800'
                      : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/40 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {/* Top row: Day number + count badge */}
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-xs sm:text-sm font-bold leading-none tabular-nums inline-flex items-center justify-center ${
                        isToday
                          ? 'w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-900 dark:bg-emerald-500 text-white text-[11px] sm:text-xs'
                          : isSelected
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : hasTx
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {hasTx && (
                      <span
                        className={`text-[9px] sm:text-[10px] font-semibold px-1 sm:px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                          isSelected
                            ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {itemCount}
                      </span>
                    )}
                  </div>

                  {/* Bottom row: Daily income/expense indicators */}
                  {hasTx && dayData && (
                    <div className="w-full mt-1">
                      {/* Compact dots on small mobile screens */}
                      <div className="flex sm:hidden items-center gap-1 mt-0.5">
                        {dayData.income > 0 && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                            aria-hidden="true"
                          />
                        )}
                        {dayData.expense > 0 && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-rose-500"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      {/* Amounts on sm+ screens */}
                      <div className="hidden sm:flex flex-col gap-0.5 text-[10px] leading-tight font-semibold tabular-nums">
                        {dayData.income > 0 && (
                          <span className="text-emerald-600 dark:text-emerald-400 truncate">
                            +฿{formatCompactAmount(dayData.income)}
                          </span>
                        )}
                        {dayData.expense > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 truncate">
                            -฿{formatCompactAmount(dayData.expense)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Detail Panel */}
          {selectedDate && selectedDayData ? (
            <div
              key={selectedDate}
              className="mt-4 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/40 p-4 animate-content-enter"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-700/70">
                <div className="flex flex-wrap items-center gap-2">
                  <ReceiptText
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t('monthly.dayTransactionsTitle', {
                      date: formatFullDate(selectedDate),
                    })}
                  </h4>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-600">
                    {t('monthly.dayItemsCount', {
                      count: selectedDayData.items.length,
                    })}
                  </span>
                  {selectedDate === todayKey && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {t('monthly.today')}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label={t('common.close')}
                  title={t('common.close')}
                  className={`p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer ${FOCUS_RING}`}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {selectedDayData.items.length === 0 ? (
                <div className="text-center py-6 text-slate-400 dark:text-slate-500 text-xs">
                  {t('monthly.emptyDay')}
                </div>
              ) : (
                <>
                  {/* Day Mini Summary */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 py-2.5 text-xs">
                    {selectedDayData.income > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200/70 dark:border-emerald-800/70 tabular-nums">
                        <span>{t('monthly.dayIncome')}:</span>
                        <span>
                          +฿
                          {selectedDayData.income.toLocaleString(locale, {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </span>
                    )}
                    {selectedDayData.expense > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold border border-rose-200/70 dark:border-rose-800/70 tabular-nums">
                        <span>{t('monthly.dayExpense')}:</span>
                        <span>
                          -฿
                          {selectedDayData.expense.toLocaleString(locale, {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </span>
                    )}
                    {selectedDayData.income > 0 && selectedDayData.expense > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold border border-slate-200/80 dark:border-slate-700 tabular-nums">
                        <span>{t('monthly.dayNet')}:</span>
                        <span>
                          {selectedDayData.income - selectedDayData.expense >= 0
                            ? '+'
                            : '-'}
                          ฿
                          {Math.abs(
                            selectedDayData.income - selectedDayData.expense
                          ).toLocaleString(locale, {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Day Transaction List */}
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-700/60 bg-white dark:bg-slate-900/70 rounded-xl border border-slate-200/70 dark:border-slate-700/60 px-2 max-h-72 overflow-y-auto">
                    {selectedDayData.items.map((tx) =>
                      renderTransactionRow(tx, false)
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="mt-3 text-center py-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
              {transactions.length === 0
                ? t('monthly.emptyMonth')
                : t('monthly.selectDayHint')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
