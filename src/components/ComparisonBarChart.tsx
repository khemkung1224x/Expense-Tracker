import React, { useState } from 'react';
import { AnnualMonthSummary } from '../types';

interface ComparisonBarChartProps {
  months: AnnualMonthSummary[];
  filterLabel: string;
}

export const ComparisonBarChart: React.FC<ComparisonBarChartProps> = ({
  months,
  filterLabel,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<AnnualMonthSummary | null>(null);

  // คำนวณค่าสูงสุดเพื่อ scale กราฟ
  const maxVal = Math.max(
    ...months.map((m) => Math.max(m.income, m.expense)),
    10000
  );
  // ปัดยอด max ให้สวยงาม
  const ceilMax = Math.ceil(maxVal / 10000) * 10000;

  const availableHeight = 160;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h4 className="font-bold text-slate-900 text-sm sm:text-base">
            เปรียบเทียบรายรับ - รายจ่าย ตลอด 12 เดือน
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            มุมมอง:{' '}
            <span className="font-semibold text-slate-800">
              {filterLabel}
            </span>
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            <span className="text-slate-600">รายรับ (Income)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            <span className="text-slate-600">รายจ่าย (Expense)</span>
          </div>
        </div>
      </div>

      {/* Bar Chart Area */}
      <div className="relative pt-3 pb-7 overflow-x-auto">
        <div
          className="min-w-[580px] relative"
          style={{ height: `${availableHeight}px` }}
        >
          {/* Subtle Grid Lines (#E2E8F0) */}
          <div className="absolute inset-0 pointer-events-none">
            {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
              <div
                key={ratio}
                style={{ bottom: `${ratio * 100}%` }}
                className="absolute left-0 right-0 h-0 flex items-center"
              >
                <span className="w-12 text-right pr-2 select-none text-[10px] font-medium text-slate-400 leading-none">
                  ฿{((ceilMax * ratio) / 1000).toFixed(0)}k
                </span>
                <div className="flex-1 border-b border-slate-200/70" />
              </div>
            ))}
          </div>

          {/* Bars Container */}
          <div className="relative pl-14 pr-2 flex items-end justify-between h-full">
            {months.map((m) => {
              const incomeHeight = (m.income / ceilMax) * availableHeight;
              const expenseHeight = (m.expense / ceilMax) * availableHeight;
              const isHovered = hoveredMonth?.month === m.month;

              return (
                <div
                  key={m.month}
                  className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer px-1 relative"
                  onMouseEnter={() => setHoveredMonth(m)}
                  onMouseLeave={() => setHoveredMonth(null)}
                >
                  {/* Bars Pair */}
                  <div className="w-full flex items-end justify-center gap-1 max-w-[32px]">
                    {/* Income Bar (Emerald) */}
                    <div
                      style={{
                        height:
                          m.income > 0
                            ? `${Math.min(Math.max(incomeHeight, 3), availableHeight)}px`
                            : '0px',
                      }}
                      className={`w-1/2 rounded-t-sm transition-all duration-200 ${
                        isHovered
                          ? 'bg-emerald-600 shadow-sm'
                          : 'bg-emerald-500 hover:bg-emerald-600'
                      }`}
                    />

                    {/* Expense Bar (Rose) */}
                    <div
                      style={{
                        height:
                          m.expense > 0
                            ? `${Math.min(Math.max(expenseHeight, 3), availableHeight)}px`
                            : '0px',
                      }}
                      className={`w-1/2 rounded-t-sm transition-all duration-200 ${
                        isHovered
                          ? 'bg-rose-600 shadow-sm'
                          : 'bg-rose-500 hover:bg-rose-600'
                      }`}
                    />
                  </div>

                  {/* Month Label */}
                  <div
                    className={`absolute top-full mt-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      isHovered
                        ? 'text-slate-900 font-bold'
                        : 'text-slate-500'
                    }`}
                  >
                    {m.monthShortTh}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hovered Month Tooltip Card (Minimal Light Design) */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs min-h-[38px] bg-slate-50 rounded-xl px-4 py-2 border border-slate-100">
        {hoveredMonth ? (
          <>
            <span className="font-bold text-slate-800">
              เดือน {hoveredMonth.monthNameTh}:
            </span>
            <div className="flex items-center gap-4">
              <span className="text-emerald-700">
                รายรับ: <b className="font-bold">฿{hoveredMonth.income.toLocaleString('th-TH')}</b>
              </span>
              <span className="text-rose-700">
                รายจ่าย: <b className="font-bold">฿{hoveredMonth.expense.toLocaleString('th-TH')}</b>
              </span>
              <span
                className={`font-bold ${
                  hoveredMonth.net >= 0 ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                สุทธิ: {hoveredMonth.net >= 0 ? '+' : ''}
                ฿{hoveredMonth.net.toLocaleString('th-TH')}
              </span>
            </div>
          </>
        ) : (
          <span className="text-slate-400 text-xs font-normal">
            * ชี้หรือแตะที่แท่งกราฟของแต่ละเดือนเพื่อดูยอดรายรับ-รายจ่ายอย่างละเอียด
          </span>
        )}
      </div>
    </div>
  );
};
