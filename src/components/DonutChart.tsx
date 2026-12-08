import { useState } from 'react';
import { CATEGORIES } from '../constants';
import { ExpenseCategory } from '../types';
import { formatVND } from '../utils/calculations';

interface DonutChartProps {
  categoryTotals: Record<ExpenseCategory, number>;
  totalExpenses: number;
  onSelectCategory?: (category: ExpenseCategory) => void;
}

export function DonutChart({
  categoryTotals,
  totalExpenses,
  onSelectCategory,
}: DonutChartProps) {
  const [activeKey, setActiveKey] = useState<ExpenseCategory | null>(null);

  const items = CATEGORIES.map((cat) => ({
    ...cat,
    amount: categoryTotals[cat.key] || 0,
    percent: totalExpenses > 0 ? ((categoryTotals[cat.key] || 0) / totalExpenses) * 100 : 0,
  })).filter((i) => i.amount > 0);

  const size = 148;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeItem = items.find((i) => i.key === activeKey) || null;

  if (totalExpenses <= 0) {
    return (
      <div className="flex items-center gap-5 py-3">
        <div className="w-[120px] h-[120px] shrink-0 rounded-full border-[18px] border-slate-100 dark:border-slate-800 flex items-center justify-center">
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">0đ</span>
        </div>
        <div className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          Chưa có dữ liệu chi tiêu để vẽ biểu đồ danh mục.
        </div>
      </div>
    );
  }

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label="Biểu đồ cơ cấu chi tiêu theo danh mục"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-slate-100 dark:stroke-slate-800"
            strokeWidth={strokeWidth}
          />
          {items.map((item) => {
            const segmentLen = (item.percent / 100) * circumference;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += segmentLen;
            const isDimmed = activeKey !== null && activeKey !== item.key;

            return (
              <circle
                key={item.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={activeKey === item.key ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${Math.max(0, segmentLen - 1.5)} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-200 cursor-pointer"
                style={{ opacity: isDimmed ? 0.35 : 1 }}
                onMouseEnter={() => setActiveKey(item.key)}
                onMouseLeave={() => setActiveKey(null)}
                onClick={() =>
                  setActiveKey((prev) => (prev === item.key ? null : item.key))
                }
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
          {activeItem ? (
            <>
              <span className="text-lg leading-none">{activeItem.emoji}</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {Math.round(activeItem.percent)}%
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[92px]">
                {activeItem.label}
              </span>
            </>
          ) : (
            <>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Tổng chi</span>
              <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {formatVND(totalExpenses)}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="w-full flex-1 space-y-1.5">
        {items.map((item) => {
          const isActive = activeKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onMouseEnter={() => setActiveKey(item.key)}
              onMouseLeave={() => setActiveKey(null)}
              onClick={() => {
                if (onSelectCategory) onSelectCategory(item.key);
                else setActiveKey((prev) => (prev === item.key ? null : item.key));
              }}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                isActive
                  ? 'bg-slate-100 dark:bg-slate-800/90'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="text-base leading-none shrink-0" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                  {item.label}
                </span>
              </div>
              <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatVND(item.amount)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 w-9 text-right">
                  {Math.round(item.percent)}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
