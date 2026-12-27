import React, { useState, useMemo } from 'react';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';

interface DataPoint {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  title: string;
  data: Record<string, number>;
  emptyMessage?: string;
  type: 'income' | 'expense';
  className?: string;
  style?: React.CSSProperties;
}

const PALETTES = {
  expense: [
    '#F43F5E', // Rose
    '#FB923C', // Orange
    '#FBBF24', // Amber
    '#10B981', // Emerald
    '#06B6D4', // Cyan
    '#3B82F6', // Blue
    '#6366F1', // Indigo
    '#8B5CF6', // Purple
    '#EC4899', // Pink
    '#14B8A6', // Teal
    '#84CC16', // Lime
    '#64748B', // Slate
  ],
  income: [
    '#10B981', // Emerald
    '#059669', // Deep Emerald
    '#34D399', // Mint
    '#0D9488', // Teal
    '#0284C7', // Sky
    '#6366F1', // Indigo
    '#8B5CF6', // Purple
    '#F59E0B', // Amber
  ],
};

export const DonutChart: React.FC<DonutChartProps> = React.memo(({
  title,
  data,
  emptyMessage,
  type,
  className = '',
  style,
}) => {
  const { language, t } = useI18n();
  const { isDark } = useTheme();
  const locale = language === 'th' ? 'th-TH' : 'en-US';
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const { chartData, total, dataKey } = useMemo(() => {
    const entries = Object.entries(data)
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);
    const sum = entries.reduce((acc, [, val]) => acc + val, 0);
    const colors = PALETTES[type];
    const points: DataPoint[] = entries.map(([label, value], idx) => ({
      label,
      value,
      color: colors[idx % colors.length],
    }));
    const key = entries.map(([k, v]) => `${k}:${v}`).join('|');
    return { chartData: points, total: sum, dataKey: key };
  }, [data, type]);

  // SVG parameters
  const size = 200;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let accumulatedPercent = 0;

  if (total === 0 || chartData.length === 0) {
    return (
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm transition-colors ${className}`}
        style={style}
      >
        <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-4 text-sm flex items-center justify-between">
          <span>{title}</span>
          <span className="text-xs text-slate-400 dark:text-slate-500 font-normal">฿0.00</span>
        </h4>
        <div className="flex flex-col items-center justify-center h-44 text-slate-400 dark:text-slate-500 text-xs">
          <div className="w-12 h-12 rounded-full border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center mb-2 text-slate-300 dark:text-slate-600">
            —
          </div>
          <p>{emptyMessage ?? t('charts.noData')}</p>
        </div>
      </div>
    );
  }

  const activeItem = hoveredIndex !== null ? chartData[hoveredIndex] : null;

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover-card-lift transition-colors ${className}`}
      style={style}
    >
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
            aria-hidden="true"
          />
          {title}
        </h4>
        <span
          className={`text-sm font-bold ${
            type === 'income'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          ฿{total.toLocaleString(locale, { minimumFractionDigits: 2 })}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* SVG Donut */}
        <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
          <div key={dataKey} className="donut-sweep-in w-full h-full">
            <svg
              width={size}
              height={size}
              className="transform -rotate-90 overflow-visible"
              role="img"
              aria-label={`${title}: ฿${total.toLocaleString(locale, { minimumFractionDigits: 2 })}`}
            >
              {/* Background track */}
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={isDark ? '#1E293B' : '#F1F5F9'}
                strokeWidth={strokeWidth}
              />
              {/* Slices */}
              {chartData.map((item, idx) => {
                const percent = item.value / total;
                const strokeDasharray = `${percent * circumference} ${circumference}`;
                const strokeDashoffset = -accumulatedPercent * circumference;
                accumulatedPercent += percent;
                const isDimmed = hoveredIndex !== null && hoveredIndex !== idx;

                return (
                  <circle
                    key={item.label}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="transparent"
                    stroke={item.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    style={{ opacity: isDimmed ? 0.65 : 1 }}
                    className="hover-donut-slice cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                );
              })}
            </svg>
          </div>

          {/* Center Info */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-3 pointer-events-none">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate max-w-[110px]">
              {activeItem ? activeItem.label : t('charts.total')}
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate max-w-[110px]">
              {activeItem
                ? `฿${activeItem.value.toLocaleString(locale)}`
                : `${chartData.length}`}
            </span>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
              {activeItem
                ? `${((activeItem.value / total) * 100).toFixed(1)}%`
                : '100%'}
            </span>
          </div>
        </div>

        {/* Legend List */}
        <div
          className="flex-1 w-full space-y-1.5 max-h-52 overflow-y-auto pr-1"
          role="list"
          aria-label={title}
        >
          {chartData.map((item, idx) => {
            const percent = ((item.value / total) * 100).toFixed(1);
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={item.label}
                role="listitem"
                tabIndex={0}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(idx)}
                onBlur={() => setHoveredIndex(null)}
                className={`flex items-center justify-between text-xs p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isHovered
                    ? 'bg-slate-100 dark:bg-slate-800 font-semibold'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2 truncate pr-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    {item.label}
                  </span>
                </div>
                <div className="text-right flex-shrink-0 flex items-center gap-2">
                  <span className="text-slate-400 dark:text-slate-500 text-[11px]">{percent}%</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    ฿{item.value.toLocaleString(locale)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

DonutChart.displayName = 'DonutChart';
