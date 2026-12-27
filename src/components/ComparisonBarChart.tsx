import React, { useState, useMemo } from 'react';
import { AnnualMonthSummary } from '../types';
import { useI18n } from '../lib/i18n';

interface ComparisonBarChartProps {
  months: AnnualMonthSummary[];
  filterLabel: string;
  className?: string;
  style?: React.CSSProperties;
}

export const ComparisonBarChart: React.FC<ComparisonBarChartProps> = React.memo(({
  months,
  filterLabel,
  className = '',
  style,
}) => {
  const { language, t } = useI18n();
  const locale = language === 'th' ? 'th-TH' : 'en-US';
  const [hoveredMonth, setHoveredMonth] = useState<AnnualMonthSummary | null>(null);

  const ceilMax = useMemo(() => {
    const maxVal = Math.max(
      ...months.map((m) => Math.max(m.income, m.expense)),
      10000
    );
    return Math.ceil(maxVal / 10000) * 10000;
  }, [months]);

  const barsKey = useMemo(
    () =>
      `${filterLabel}:${months.map((m) => `${m.month}-${m.income}-${m.expense}`).join('|')}`,
    [filterLabel, months]
  );

  const availableHeight = 160;

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm hover-card-lift transition-colors ${className}`}
      style={style}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
            {t('charts.comparisonTitle')}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('annual.viewLabel')}{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {filterLabel}
            </span>
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
            <span className="text-slate-600 dark:text-slate-300">{t('charts.income')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
            <span className="text-slate-600 dark:text-slate-300">{t('charts.expense')}</span>
          </div>
        </div>
      </div>

      {/* Bar Chart Area */}
      <div className="relative pt-3 pb-7 overflow-x-auto">
        <div
          className="min-w-[580px] relative"
          style={{ height: `${availableHeight}px` }}
          role="img"
          aria-label={t('charts.comparisonTitle')}
        >
          {/* Subtle Grid Lines */}
          <div className="absolute inset-0 pointer-events-none">
            {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
              <div
                key={ratio}
                style={{ bottom: `${ratio * 100}%` }}
                className="absolute left-0 right-0 h-0 flex items-center"
              >
                <span className="w-12 text-right pr-2 select-none text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none">
                  ฿{((ceilMax * ratio) / 1000).toFixed(0)}k
                </span>
                <div className="flex-1 border-b border-slate-200/70 dark:border-slate-800" />
              </div>
            ))}
          </div>

          {/* Bars Container */}
          <div key={barsKey} className="relative pl-14 pr-2 flex items-end justify-between h-full">
            {months.map((m) => {
              const incomeHeight = (m.income / ceilMax) * availableHeight;
              const expenseHeight = (m.expense / ceilMax) * availableHeight;
              const isHovered = hoveredMonth?.month === m.month;
              const monthShort = t(`monthsShort.${m.month}`);
              const monthFull = t(`months.${m.month}`);
              const barIndex = Math.max(0, m.month - 1);

              return (
                <div
                  key={m.month}
                  tabIndex={0}
                  role="button"
                  aria-label={`${monthFull}: ${t('charts.income')} ฿${m.income.toLocaleString(locale)}, ${t('charts.expense')} ฿${m.expense.toLocaleString(locale)}`}
                  className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer px-1 relative rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  onMouseEnter={() => setHoveredMonth(m)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  onFocus={() => setHoveredMonth(m)}
                  onBlur={() => setHoveredMonth(null)}
                >
                  {/* Bars Pair */}
                  <div className="w-full flex items-end justify-center gap-1 max-w-[32px]">
                    {/* Income Bar (Emerald) */}
                    <div
                      style={
                        {
                          height:
                            m.income > 0
                              ? `${Math.min(Math.max(incomeHeight, 3), availableHeight)}px`
                              : '0px',
                          '--bar-index': barIndex,
                        } as React.CSSProperties
                      }
                      className={`w-1/2 rounded-t-sm bar-grow-y transition-colors duration-200 ${
                        isHovered
                          ? 'bg-emerald-600 dark:bg-emerald-400 shadow-sm'
                          : 'bg-emerald-500 hover:bg-emerald-600 dark:hover:bg-emerald-400'
                      }`}
                    />

                    {/* Expense Bar (Rose) */}
                    <div
                      style={
                        {
                          height:
                            m.expense > 0
                              ? `${Math.min(Math.max(expenseHeight, 3), availableHeight)}px`
                              : '0px',
                          '--bar-index': barIndex,
                        } as React.CSSProperties
                      }
                      className={`w-1/2 rounded-t-sm bar-grow-y transition-colors duration-200 ${
                        isHovered
                          ? 'bg-rose-600 dark:bg-rose-400 shadow-sm'
                          : 'bg-rose-500 hover:bg-rose-600 dark:hover:bg-rose-400'
                      }`}
                    />
                  </div>

                  {/* Month Label */}
                  <div
                    className={`absolute top-full mt-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      isHovered
                        ? 'text-slate-900 dark:text-slate-100 font-bold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {monthShort}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hovered Month Tooltip Card */}
      <div
        aria-live="polite"
        className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs min-h-[38px] bg-slate-50 dark:bg-slate-800/60 rounded-xl px-4 py-2 border border-slate-100 dark:border-slate-800"
      >
        {hoveredMonth ? (
          <>
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {t(`months.${hoveredMonth.month}`)}:
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-emerald-700 dark:text-emerald-400">
                {t('charts.income')}: <b className="font-bold">฿{hoveredMonth.income.toLocaleString(locale)}</b>
              </span>
              <span className="text-rose-700 dark:text-rose-400">
                {t('charts.expense')}: <b className="font-bold">฿{hoveredMonth.expense.toLocaleString(locale)}</b>
              </span>
              <span
                className={`font-bold ${
                  hoveredMonth.net >= 0
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-rose-800 dark:text-rose-300'
                }`}
              >
                {t('charts.net')}: {hoveredMonth.net >= 0 ? '+' : ''}
                ฿{hoveredMonth.net.toLocaleString(locale)}
              </span>
            </div>
          </>
        ) : (
          <span className="text-slate-400 dark:text-slate-500 text-xs font-normal">
            {language === 'th'
              ? '* ชี้หรือแตะที่แท่งกราฟของแต่ละเดือนเพื่อดูยอดรายรับ-รายจ่ายอย่างละเอียด'
              : '* Hover or focus on any monthly bar to inspect income and expense details'}
          </span>
        )}
      </div>
    </div>
  );
});

ComparisonBarChart.displayName = 'ComparisonBarChart';
