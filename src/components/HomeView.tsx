import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  BedDouble,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Info,
  MapPin,
  Minus,
  Navigation,
  Plus,
  QrCode,
  Receipt,
  Share2,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { CATEGORY_MAP, FUND_PAYER_ID, FUND_PAYER_LABEL } from '../constants';
import {
  Advance,
  AppState,
  Expense,
  ExpenseCategory,
  Family,
  ItineraryItem,
  TripSummary,
} from '../types';
import {
  compareItineraryItems,
  formatDateOnly,
  formatDateTime,
  formatHeadcount,
  formatVND,
} from '../utils/calculations';
import { DonutChart } from './DonutChart';

interface HomeViewProps {
  state: AppState;
  summary: TripSummary;
  isAdmin: boolean;
  onOpenQr: () => void;
  onViewAllExpenses: (category?: ExpenseCategory) => void;
  onAddFamily: () => void;
  onEditFamily: (family: Family) => void;
  onDeleteFamily: (family: Family) => void;
  onAdjustMembers: (familyId: string, field: 'adults' | 'children', delta: number) => void;
  onToggleRoom: (familyId: string) => void;
  onAdjustRooms: (familyId: string, delta: number) => void;
  onAddAdvance: (familyId?: string, defaultType?: 'advance' | 'withdraw') => void;
  onEditAdvance: (advance: Advance) => void;
  onDeleteAdvance: (advance: Advance) => void;
  onAddExpense: (familyId?: string) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onAddItinerary: () => void;
  onEditItinerary: (item: ItineraryItem) => void;
  onDeleteItinerary: (item: ItineraryItem) => void;
  onShareSummary: () => void;
}

function buildMapsHref(item: ItineraryItem): string {
  const raw = item.mapLink?.trim();
  if (raw) {
    if (/^https?:\/\//i.test(raw)) return raw;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(raw)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`;
}

function formatItineraryRange(startTime: string, endTime?: string): string {
  if (!endTime) return formatDateTime(startTime);
  const startDay = startTime.split('T')[0];
  const endDay = endTime.split('T')[0];
  if (startDay === endDay) {
    const startClock = startTime.split('T')[1]?.slice(0, 5) || '';
    const endClock = endTime.split('T')[1]?.slice(0, 5) || '';
    const parts = startDay.split('-');
    const dayStr = parts.length === 3 ? `${parts[2]}/${parts[1]}` : startDay;
    return `${startClock} – ${endClock} · ${dayStr}`;
  }
  return `${formatDateTime(startTime)} → ${formatDateTime(endTime)}`;
}

type ItineraryPhase = 'upcoming' | 'active' | 'warning' | 'critical' | 'past';

interface ItineraryStatusInfo {
  phase: ItineraryPhase;
  remainingMs: number;
  remainingPercent: number;
}

function parseLocalDateTimeMs(value?: string): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (match) {
    const [, y, m, d, hh = '0', mm = '0', ss = '0'] = match;
    const ms = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss),
      0
    ).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  const fallback = Date.parse(value);
  return Number.isNaN(fallback) ? null : fallback;
}

function formatRemainingDuration(ms: number): string {
  if (ms < 60_000) return 'dưới 1 phút';
  const totalMins = Math.ceil(ms / 60_000);
  if (totalMins < 60) return `${totalMins} phút`;
  const totalHours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  if (totalHours < 24) {
    return remMins > 0 ? `${totalHours}g ${remMins}p` : `${totalHours} giờ`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days} ngày ${remHours}g` : `${days} ngày`;
}

function getItineraryStatus(
  item: ItineraryItem,
  nextChronoItem: ItineraryItem | undefined,
  nowMs: number
): ItineraryStatusInfo {
  const startMs = parseLocalDateTimeMs(item.startTime);
  if (startMs === null) {
    return { phase: 'upcoming', remainingMs: 0, remainingPercent: 100 };
  }

  let endMs = parseLocalDateTimeMs(item.endTime);
  if (endMs === null || endMs <= startMs) {
    const nextStartMs = parseLocalDateTimeMs(nextChronoItem?.startTime);
    const sameDay =
      nextChronoItem &&
      (nextChronoItem.startTime || '').split('T')[0] === (item.startTime || '').split('T')[0];
    if (sameDay && nextStartMs !== null && nextStartMs > startMs) {
      endMs = nextStartMs;
    } else {
      endMs = startMs + 60 * 60 * 1000;
    }
  }

  if (nowMs < startMs) {
    return { phase: 'upcoming', remainingMs: endMs - startMs, remainingPercent: 100 };
  }
  if (nowMs >= endMs) {
    return { phase: 'past', remainingMs: 0, remainingPercent: 0 };
  }

  const totalMs = endMs - startMs;
  const remainingMs = Math.max(0, endMs - nowMs);
  const ratio = totalMs > 0 ? remainingMs / totalMs : 0;
  const remainingPercent = Math.max(0, Math.min(100, Math.round(ratio * 100)));

  if (ratio <= 0.15) {
    return { phase: 'critical', remainingMs, remainingPercent };
  }
  if (ratio <= 0.3) {
    return { phase: 'warning', remainingMs, remainingPercent };
  }
  return { phase: 'active', remainingMs, remainingPercent };
}

export function HomeView({
  state,
  summary,
  isAdmin,
  onOpenQr,
  onViewAllExpenses,
  onAddFamily,
  onEditFamily,
  onDeleteFamily,
  onAdjustMembers,
  onToggleRoom,
  onAdjustRooms,
  onAddAdvance,
  onEditAdvance,
  onDeleteAdvance,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onAddItinerary,
  onEditItinerary,
  onDeleteItinerary,
  onShareSummary,
}: HomeViewProps) {
  const [timelineExpanded, setTimelineExpanded] = useState(true);
  const [showAllStops, setShowAllStops] = useState(false);
  const [showShareTooltip, setShowShareTooltip] = useState(false);
  const shareCardRef = useRef<HTMLDivElement | null>(null);
  const [expandedAdvances, setExpandedAdvances] = useState<Record<string, boolean>>({});
  const [expandedFamilies, setExpandedFamilies] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showShareTooltip) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (shareCardRef.current && !shareCardRef.current.contains(e.target as Node)) {
        setShowShareTooltip(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowShareTooltip(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showShareTooltip]);

  const toggleFamilyAdvances = (id: string) => {
    setExpandedAdvances((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleFamilyExpenses = (id: string) => {
    setExpandedFamilies((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const recentExpenses = [...state.expenses]
    .sort((a, b) => b.dateTime.localeCompare(a.dateTime))
    .slice(0, 5);

  const getFamily = (id: string) => state.families.find((f) => f.id === id);

  const dateRange =
    state.settings.startDate && state.settings.endDate
      ? `${formatDateOnly(state.settings.startDate)} – ${formatDateOnly(state.settings.endDate)}`
      : formatDateOnly(state.settings.startDate || state.settings.endDate);

  return (
    <div className="space-y-8">
      {/* A. KHỐI TỔNG QUAN TRÊN CÙNG */}
      <section aria-label="Tổng quan chuyến đi" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {state.settings.tripName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
              {state.settings.location && <span>{state.settings.location}</span>}
              {state.settings.location && dateRange && <span aria-hidden="true">·</span>}
              {dateRange && <span>{dateRange}</span>}
              {(state.settings.location || dateRange) && <span aria-hidden="true">·</span>}
              <span className="tabular-nums">
                {state.families.length} gia đình
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
                {summary.totalAdults + summary.totalChildren} người tham gia
              </span>
              <span className="tabular-nums">
                ({summary.totalAdults} lớn, {summary.totalChildren} nhỏ ·{' '}
                {formatHeadcount(summary.totalHeadcount)} đầu người)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenQr}
            className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] active:scale-[0.98] text-white font-semibold text-base flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <QrCode className="w-5 h-5" />
            <span>Quét QR ứng tiền</span>
          </button>
        </div>

        {/* TIMELINE LỘ TRÌNH GỌN GÀNG */}
        {(() => {
          const chronologicalStops = [...(state.itinerary || [])].sort(compareItineraryItems);
          const withStatus = chronologicalStops.map((item, idx) => ({
            item,
            status: getItineraryStatus(item, chronologicalStops[idx + 1], nowMs),
          }));
          const activeAndUpcoming = withStatus.filter((entry) => entry.status.phase !== 'past');
          const pastStops = withStatus.filter((entry) => entry.status.phase === 'past');
          const orderedStops = [...activeAndUpcoming, ...pastStops];

          const visibleStops = showAllStops ? orderedStops : orderedStops.slice(0, 3);
          const hiddenCount = Math.max(0, orderedStops.length - visibleStops.length);
          const distinctActiveDays = new Set(
            activeAndUpcoming
              .map((s) => (s.item.startTime || '').split('T')[0])
              .filter(Boolean)
          );
          const showDayHeaders = distinctActiveDays.size > 1;
          const firstStop = chronologicalStops[0];
          const lastStop = chronologicalStops[chronologicalStops.length - 1];

          return (
            <div className="bg-white dark:bg-[#131E24] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-4 py-3.5 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTimelineExpanded((prev) => !prev)}
                  className="flex-1 min-h-[40px] flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#0E7C86] dark:text-[#22B8C7] shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        Lộ trình chuyến đi
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        · {chronologicalStops.length} chặng
                      </span>
                    </div>
                    {!timelineExpanded && firstStop && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                        {formatDateTime(firstStop.startTime)} ({firstStop.location})
                        {lastStop && lastStop.id !== firstStop.id
                          ? ` → ${formatDateTime(lastStop.endTime || lastStop.startTime)} (${lastStop.location})`
                          : ''}
                      </p>
                    )}
                  </div>
                  {timelineExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />
                  )}
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={onAddItinerary}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#0E7C86] dark:text-[#34D1DF] text-xs sm:text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm chặng</span>
                  </button>
                )}
              </div>

              {timelineExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {chronologicalStops.length === 0 ? (
                    <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <span>Chưa có mốc lộ trình nào (xuất phát, điểm dừng, kết thúc).</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={onAddItinerary}
                          className="text-sm font-semibold text-[#0E7C86] dark:text-[#22B8C7] hover:underline text-left sm:text-right cursor-pointer"
                        >
                          + Tạo chặng đầu tiên
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-0">
                      {visibleStops.map(({ item, status }, idx) => {
                        const isLastVisible = idx === visibleStops.length - 1;
                        const prevEntry = idx > 0 ? visibleStops[idx - 1] : undefined;
                        const nextEntry = !isLastVisible ? visibleStops[idx + 1] : undefined;
                        const { phase, remainingMs, remainingPercent } = status;
                        const isPast = phase === 'past';
                        const isLive = phase === 'active' || phase === 'warning' || phase === 'critical';
                        const isFirstPast = isPast && (!prevEntry || prevEntry.status.phase !== 'past');

                        const defaultMarkerColor =
                          item.stopType === 'start'
                            ? 'bg-emerald-600'
                            : item.stopType === 'end'
                            ? 'bg-[#EA580C]'
                            : 'bg-[#0E7C86]';

                        const markerColor =
                          phase === 'critical'
                            ? 'bg-red-600'
                            : phase === 'warning'
                            ? 'bg-amber-500'
                            : phase === 'active'
                            ? 'bg-emerald-500'
                            : phase === 'past'
                            ? 'bg-slate-300 dark:bg-slate-600'
                            : defaultMarkerColor;

                        const typeLabel =
                          item.stopType === 'start'
                            ? 'Bắt đầu'
                            : item.stopType === 'end'
                            ? 'Kết thúc'
                            : 'Điểm dừng';

                        const defaultTypeTextColor =
                          item.stopType === 'start'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.stopType === 'end'
                            ? 'text-orange-700 dark:text-orange-400'
                            : 'text-[#0E7C86] dark:text-[#22B8C7]';

                        const typeTextColor =
                          phase === 'critical'
                            ? 'text-red-700 dark:text-red-300'
                            : phase === 'warning'
                            ? 'text-amber-700 dark:text-amber-300'
                            : phase === 'active'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : phase === 'past'
                            ? 'text-slate-400 dark:text-slate-500'
                            : defaultTypeTextColor;

                        const rowHighlightClass =
                          phase === 'critical'
                            ? 'rounded-xl px-3 py-2.5 -mx-1.5 mb-2 border animate-itinerary-alarm'
                            : phase === 'warning'
                            ? 'rounded-xl px-3 py-2.5 -mx-1.5 mb-2 bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300/90 dark:border-amber-700/70'
                            : phase === 'active'
                            ? 'rounded-xl px-3 py-2.5 -mx-1.5 mb-2 bg-emerald-50/85 dark:bg-emerald-950/35 border border-emerald-300/80 dark:border-emerald-700/70'
                            : phase === 'past'
                            ? 'opacity-55'
                            : '';

                        const progressBarColor =
                          phase === 'critical'
                            ? 'bg-red-600 dark:bg-red-400'
                            : phase === 'warning'
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-emerald-500 dark:bg-emerald-400';

                        const progressTrackColor =
                          phase === 'critical'
                            ? 'bg-red-200/80 dark:bg-red-900/60'
                            : phase === 'warning'
                            ? 'bg-amber-200/70 dark:bg-amber-900/50'
                            : 'bg-emerald-200/70 dark:bg-emerald-900/50';

                        const currentDay = (item.startTime || '').split('T')[0];
                        const prevDay =
                          prevEntry && prevEntry.status.phase !== 'past'
                            ? (prevEntry.item.startTime || '').split('T')[0]
                            : '';
                        const nextDay =
                          nextEntry && nextEntry.status.phase !== 'past'
                            ? (nextEntry.item.startTime || '').split('T')[0]
                            : '';
                        const isNewDay =
                          !isPast && showDayHeaders && currentDay && currentDay !== prevDay;
                        const isLastInSection =
                          isLastVisible ||
                          (isPast && false) ||
                          (!isPast && nextEntry?.status.phase === 'past') ||
                          (!isPast && showDayHeaders && nextDay !== currentDay);

                        return (
                          <div key={item.id}>
                            {isNewDay && (
                              <div
                                className={`text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 tabular-nums ${
                                  idx === 0
                                    ? 'mb-2'
                                    : 'mt-3 mb-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80'
                                }`}
                              >
                                Ngày {formatDateOnly(currentDay)}
                              </div>
                            )}
                            {isFirstPast && (
                              <div
                                className={`text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 tabular-nums ${
                                  idx === 0
                                    ? 'mb-2'
                                    : 'mt-3 mb-2 pt-2.5 border-t border-dashed border-slate-200 dark:border-slate-800'
                                }`}
                              >
                                Đã qua ({pastStops.length})
                              </div>
                            )}
                            <div className={`flex gap-3 transition-colors ${rowHighlightClass}`}>
                              {/* Đường timeline nối dọc */}
                              <div className="flex flex-col items-center pt-1.5 shrink-0 w-3.5">
                                <span className="relative flex w-2.5 h-2.5 shrink-0" aria-hidden="true">
                                  {(phase === 'active' || phase === 'critical') && (
                                    <span
                                      className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                                        phase === 'critical' ? 'bg-red-500' : 'bg-emerald-400'
                                      }`}
                                    />
                                  )}
                                  <span
                                    className={`relative inline-flex w-2.5 h-2.5 rounded-full ${markerColor}`}
                                  />
                                </span>
                                {!isLastInSection && !isLive && (
                                  <span
                                    className="w-px flex-1 bg-slate-200 dark:bg-slate-700 my-1"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>

                              {/* Nội dung chặng */}
                              <div
                                className={`flex-1 min-w-0 ${
                                  isLive ? 'pb-0' : isLastVisible ? 'pb-0.5' : 'pb-3'
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                      <span className={`font-semibold ${typeTextColor}`}>
                                        {typeLabel}
                                      </span>
                                      <span
                                        aria-hidden="true"
                                        className="text-slate-300 dark:text-slate-600"
                                      >
                                        ·
                                      </span>
                                      <span
                                        className={`tabular-nums ${
                                          isPast
                                            ? 'text-slate-400 dark:text-slate-500 line-through'
                                            : phase === 'critical'
                                            ? 'text-red-700 dark:text-red-200 font-medium'
                                            : phase === 'warning'
                                            ? 'text-amber-800 dark:text-amber-200 font-medium'
                                            : phase === 'active'
                                            ? 'text-emerald-800 dark:text-emerald-200 font-medium'
                                            : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                      >
                                        {formatItineraryRange(item.startTime, item.endTime)}
                                      </span>
                                      {isLive && (
                                        <span
                                          className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                                            phase === 'critical'
                                              ? 'text-red-700 dark:text-red-200'
                                              : phase === 'warning'
                                              ? 'text-amber-700 dark:text-amber-300'
                                              : 'text-emerald-700 dark:text-emerald-300'
                                          }`}
                                        >
                                          <Clock className="w-3 h-3 shrink-0" />
                                          {phase === 'critical'
                                            ? `Sắp hết giờ · còn ${formatRemainingDuration(remainingMs)} (${remainingPercent}%)`
                                            : phase === 'warning'
                                            ? `Còn ${formatRemainingDuration(remainingMs)} (${remainingPercent}%)`
                                            : `Đang diễn ra · còn ${formatRemainingDuration(remainingMs)} (${remainingPercent}%)`}
                                        </span>
                                      )}
                                      {isPast && (
                                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                          · Đã qua
                                        </span>
                                      )}
                                    </div>
                                    <p
                                      className={`text-sm font-semibold leading-snug mt-0.5 ${
                                        isPast
                                          ? 'text-slate-400 dark:text-slate-500 line-through decoration-slate-400/80'
                                          : phase === 'critical'
                                          ? 'text-red-950 dark:text-red-50'
                                          : phase === 'warning'
                                          ? 'text-amber-950 dark:text-amber-50'
                                          : phase === 'active'
                                          ? 'text-emerald-950 dark:text-emerald-50'
                                          : 'text-slate-900 dark:text-white'
                                      }`}
                                    >
                                      {item.title}
                                    </p>
                                    <p
                                      className={`text-xs truncate mt-0.5 ${
                                        isPast
                                          ? 'text-slate-400 dark:text-slate-500 line-through'
                                          : phase === 'critical'
                                          ? 'text-red-800/90 dark:text-red-200/85'
                                          : phase === 'warning'
                                          ? 'text-amber-900/80 dark:text-amber-200/80'
                                          : phase === 'active'
                                          ? 'text-emerald-900/80 dark:text-emerald-200/80'
                                          : 'text-slate-600 dark:text-slate-400'
                                      }`}
                                    >
                                      {item.location}
                                      {item.note ? ` · ${item.note}` : ''}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <a
                                      href={buildMapsHref(item)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                                        isPast
                                          ? 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                                          : phase === 'critical'
                                          ? 'bg-white/90 dark:bg-red-950/80 text-red-700 dark:text-red-200 hover:bg-white'
                                          : phase === 'warning'
                                          ? 'bg-white/90 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 hover:bg-white'
                                          : phase === 'active'
                                          ? 'bg-white/90 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 hover:bg-white'
                                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-700 dark:text-slate-200 hover:text-[#0E7C86] dark:hover:text-[#22B8C7]'
                                      }`}
                                    >
                                      <Navigation className="w-3.5 h-3.5" />
                                      <span>Định vị</span>
                                    </a>
                                    {isAdmin && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => onEditItinerary(item)}
                                          aria-label={`Sửa chặng ${item.title}`}
                                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onDeleteItinerary(item)}
                                          aria-label={`Xóa chặng ${item.title}`}
                                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {isLive && (
                                  <div
                                    className={`mt-2 h-1.5 w-full rounded-full overflow-hidden ${progressTrackColor}`}
                                    role="progressbar"
                                    aria-valuenow={remainingPercent}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-label={`Thời gian còn lại của chặng ${item.title}: ${remainingPercent}%`}
                                  >
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${progressBarColor}`}
                                      style={{ width: `${remainingPercent}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {(hiddenCount > 0 || (showAllStops && orderedStops.length > 3)) && (
                        <div className="pt-2 pl-6">
                          <button
                            type="button"
                            onClick={() => setShowAllStops((prev) => !prev)}
                            className="text-xs font-semibold text-[#0E7C86] dark:text-[#22B8C7] hover:underline cursor-pointer"
                          >
                            {showAllStops
                              ? 'Thu gọn bớt'
                              : `Xem thêm ${hiddenCount} chặng nữa (${orderedStops.length})`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* Cảnh báo chi vượt tiền ứng */}
        {summary.isOverBudget && (
          <div
            role="alert"
            className="flex items-start gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-200"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <div className="text-sm leading-relaxed">
              <strong className="font-bold">Đã chi vượt tiền ứng:</strong> Tổng chi tiêu đang vượt
              quỹ ứng{' '}
              <span className="font-bold tabular-nums">
                {formatVND(Math.abs(summary.remainingFund))}
              </span>
              . Các gia đình nên ứng thêm để cân bằng quỹ chung.
            </div>
          </div>
        )}

        {/* Nhắc chọn phòng khi đã có khoản chi lưu trú nhưng chưa gia đình nào tick có phòng */}
        {summary.lodgingExpenses > 0 && summary.totalRooms === 0 && (
          <div
            role="status"
            className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200"
          >
            <BedDouble className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="text-sm leading-relaxed">
              <strong className="font-bold">Chưa chọn gia đình có phòng:</strong> Đang có{' '}
              <span className="font-bold tabular-nums">
                {formatVND(summary.lodgingExpenses)}
              </span>{' '}
              tiền lưu trú chưa được chia. Hãy tick chọn{' '}
              <strong className="font-semibold">“Có phòng”</strong> ở từng gia đình có đặt phòng bên dưới.
            </div>
          </div>
        )}

        {/* 4 thẻ số liệu lớn */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white dark:bg-[#131E24] rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Tổng tiền ứng
            </p>
            <p className="text-xl sm:text-2xl font-bold text-[#0E7C86] dark:text-[#22B8C7] tabular-nums mt-1.5 break-all">
              {formatVND(summary.totalAdvances)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {state.advances.length} lượt ứng / trích
            </p>
          </div>

          <div className="bg-white dark:bg-[#131E24] rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Tổng chi tiêu
            </p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1.5 break-all">
              {formatVND(summary.totalExpenses)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {state.expenses.length} khoản chi
            </p>
          </div>

          <div
            className={`rounded-2xl p-4 sm:p-5 border ${
              summary.isOverBudget
                ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                : 'bg-white dark:bg-[#131E24] border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Tổng tiền còn lại
            </p>
            <p
              className={`text-xl sm:text-2xl font-bold tabular-nums mt-1.5 break-all ${
                summary.isOverBudget
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatVND(summary.remainingFund)}
            </p>
            <p
              className={`text-xs mt-1 font-medium ${
                summary.isOverBudget
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {summary.isOverBudget ? 'Đã chi vượt tiền ứng' : 'Trong hạn mức quỹ'}
            </p>
          </div>

          <div
            ref={shareCardRef}
            onMouseEnter={() => setShowShareTooltip(true)}
            onMouseLeave={() => setShowShareTooltip(false)}
            onClick={() => setShowShareTooltip((prev) => !prev)}
            role="button"
            tabIndex={0}
            aria-expanded={showShareTooltip}
            aria-label="Xem chi tiết phần phải chịu theo từng gia đình"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setShowShareTooltip((prev) => !prev);
              }
            }}
            className="relative bg-white dark:bg-[#131E24] rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700/80 transition-colors cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-orange-400/60"
          >
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
                {summary.lodgingExpenses > 0 ? 'Chi chung / đầu người' : 'Chi phí / đầu người'}
              </p>
              <Info className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-orange-600 dark:text-orange-400 tabular-nums mt-1.5 break-all">
              {formatVND(summary.costPerHead)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {summary.lodgingExpenses > 0
                ? summary.totalRooms > 0
                  ? `${formatHeadcount(summary.totalHeadcount)} ĐN · Phòng: ${formatVND(summary.costPerRoom)}`
                  : `${formatHeadcount(summary.totalHeadcount)} ĐN · Chưa chọn phòng`
                : `Tổng ${formatHeadcount(summary.totalHeadcount)} đầu người`}
            </p>

            {/* Popover danh sách đầu người & số tiền phải chịu từng gia đình */}
            {showShareTooltip && summary.familyStats.length > 0 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full pt-2 z-40 w-[min(92vw,340px)] cursor-default"
              >
                <div className="bg-white dark:bg-[#131E24] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl shadow-slate-900/12 dark:shadow-black/40 p-3.5 sm:p-4">
                  <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Chi tiết phải chịu từng gia đình
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      1 ĐN = {formatVND(summary.costPerHead)}
                      {summary.lodgingExpenses > 0 && summary.totalRooms > 0
                        ? ` · 1 phòng = ${formatVND(summary.costPerRoom)}`
                        : ''}
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-72 overflow-y-auto my-1">
                    {summary.familyStats.map((fs) => (
                      <div
                        key={fs.family.id}
                        className="py-2 flex items-start justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5"
                            style={{ backgroundColor: fs.family.color }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {fs.family.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {fs.family.adults}L, {fs.family.children}N ={' '}
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {formatHeadcount(fs.headcount)} ĐN
                              </span>
                              {fs.rooms > 0 ? ` · ${fs.rooms} phòng` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            {formatVND(fs.fairShare)}
                          </p>
                          {summary.lodgingExpenses > 0 && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {fs.rooms > 0
                                ? `Phòng ${formatVND(fs.lodgingShare)}`
                                : 'Không ở phòng'}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      Tổng ({formatHeadcount(summary.totalHeadcount)} ĐN
                      {summary.totalRooms > 0 ? ` · ${summary.totalRooms} phòng` : ''})
                    </span>
                    <span className="font-bold text-orange-600 dark:text-orange-400">
                      {formatVND(
                        summary.familyStats.reduce((sum, fs) => sum + fs.fairShare, 0)
                      )}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Biểu đồ tròn + Lịch sử chi tiêu gần nhất */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-5 bg-white dark:bg-[#131E24] rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
            <div className="mb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Cơ cấu chi tiêu
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Chạm vào danh mục để xem chi tiết
              </p>
            </div>
            <DonutChart
              categoryTotals={summary.categoryTotals}
              totalExpenses={summary.totalExpenses}
              onSelectCategory={(cat) => onViewAllExpenses(cat)}
            />
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#131E24] rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Lịch sử chi tiêu gần nhất
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAdmin ? '5 khoản mới nhất · Bấm vào dòng để chỉnh sửa' : '5 khoản chi mới nhất'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onViewAllExpenses()}
                className="min-h-[40px] px-3 py-1.5 text-sm font-semibold text-[#0E7C86] dark:text-[#22B8C7] hover:bg-teal-50 dark:hover:bg-teal-950/50 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Xem tất cả
              </button>
            </div>

            {recentExpenses.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                <span className="text-3xl mb-2" aria-hidden="true">
                  🧾
                </span>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {isAdmin
                    ? 'Chưa có khoản chi nào, bấm + để thêm'
                    : 'Chưa có khoản chi tiêu nào'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onAddExpense()}
                    className="mt-3 min-h-[44px] px-4 py-2 rounded-xl bg-[#0E7C86] text-white text-sm font-semibold hover:bg-[#0C636C] cursor-pointer"
                  >
                    Thêm khoản chi đầu tiên
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentExpenses.map((exp) => {
                  const cat = CATEGORY_MAP[exp.category] || CATEGORY_MAP.other;
                  const fam = getFamily(exp.familyId);
                  const total = exp.quantity * exp.unitPrice;
                  const content = (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl ${cat.softBg} flex items-center justify-center text-lg shrink-0`}
                          aria-hidden="true"
                        >
                          {cat.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                            {exp.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {formatDateTime(exp.dateTime)} ·{' '}
                            {exp.familyId === FUND_PAYER_ID
                              ? FUND_PAYER_LABEL
                              : fam
                              ? fam.name
                              : 'Không rõ'}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {formatVND(total)}
                      </span>
                    </>
                  );

                  return isAdmin ? (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => onEditExpense(exp)}
                      className="w-full min-h-[60px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                    >
                      {content}
                    </button>
                  ) : (
                    <div
                      key={exp.id}
                      className="w-full min-h-[60px] py-2.5 flex items-center justify-between gap-3 text-left"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* B. DANH SÁCH TỪNG GIA ĐÌNH */}
      <section aria-label="Danh sách từng gia đình" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Các gia đình tham gia
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Tổng {summary.totalAdults + summary.totalChildren} người ({summary.totalAdults} lớn,{' '}
              {summary.totalChildren} nhỏ)
              {summary.totalRooms > 0 ? ` · ${summary.totalRooms} phòng` : ''} · Hệ số: 1 lớn ={' '}
              {state.settings.adultWeight} · 1 nhỏ = {state.settings.childWeight} đầu người
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={onAddFamily}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Thêm gia đình</span>
            </button>
          )}
        </div>

        {summary.familyStats.length === 0 ? (
          <div className="bg-white dark:bg-[#131E24] rounded-2xl p-10 border border-slate-200/80 dark:border-slate-800 text-center">
            <p className="text-4xl mb-3" aria-hidden="true">
              👨‍👩‍👧‍👦
            </p>
            <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
              Chưa có gia đình nào trong chuyến đi
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAdmin
                ? 'Thêm ít nhất một gia đình để bắt đầu tính đầu người và chia tiền.'
                : 'Quản trị viên chưa cập nhật danh sách gia đình.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={onAddFamily}
                className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0E7C86] text-white text-sm font-semibold hover:bg-[#0C636C] cursor-pointer"
              >
                Thêm gia đình đầu tiên
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {summary.familyStats.map((fs) => {
              const { family } = fs;
              const isAdvancesExpanded = Boolean(expandedAdvances[family.id]);
              const isExpanded = Boolean(expandedFamilies[family.id]);
              const roundedNet = Math.round(fs.netBalance);
              const needsToPay = roundedNet > 500;
              const getsRefund = roundedNet < -500;

              return (
                <article
                  key={family.id}
                  className="bg-white dark:bg-[#131E24] rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between"
                >
                  <div>
                    {/* Header gia đình */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-bold text-base shrink-0"
                          style={{ backgroundColor: family.color }}
                        >
                          {family.avatarText}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                            {family.name}
                          </h3>
                          <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                            Tổng{' '}
                            <strong className="text-slate-800 dark:text-slate-200">
                              {formatHeadcount(fs.headcount)}
                            </strong>{' '}
                            đầu người
                          </p>
                        </div>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditFamily(family)}
                            aria-label={`Sửa ${family.name}`}
                            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFamily(family)}
                            aria-label={`Xóa ${family.name}`}
                            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Số người lớn / trẻ nhỏ (chỉ Admin có nút +/−) */}
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 rounded-xl px-3 py-2">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Người lớn
                        </span>
                        {isAdmin ? (
                          <div className="flex items-center gap-1 -mr-1">
                            <button
                              type="button"
                              onClick={() => onAdjustMembers(family.id, 'adults', -1)}
                              disabled={family.adults <= 0}
                              aria-label={`Giảm người lớn của ${family.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-base font-bold tabular-nums text-slate-900 dark:text-white">
                              {family.adults}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustMembers(family.id, 'adults', 1)}
                              aria-label={`Tăng người lớn của ${family.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                            {family.adults}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 rounded-xl px-3 py-2">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Trẻ nhỏ
                        </span>
                        {isAdmin ? (
                          <div className="flex items-center gap-1 -mr-1">
                            <button
                              type="button"
                              onClick={() => onAdjustMembers(family.id, 'children', -1)}
                              disabled={family.children <= 0}
                              aria-label={`Giảm trẻ nhỏ của ${family.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-base font-bold tabular-nums text-slate-900 dark:text-white">
                              {family.children}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustMembers(family.id, 'children', 1)}
                              aria-label={`Tăng trẻ nhỏ của ${family.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                            {family.children}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Checkbox có phòng lưu trú + số lượng phòng */}
                    <div
                      className={`mt-2.5 flex items-center justify-between gap-2 rounded-xl px-3 py-2 border transition-colors ${
                        family.hasRoom
                          ? 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-200/80 dark:border-teal-800/70'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-transparent'
                      }`}
                    >
                      {isAdmin ? (
                        <label className="flex items-center gap-2 min-h-[32px] cursor-pointer select-none min-w-0">
                          <input
                            type="checkbox"
                            checked={Boolean(family.hasRoom)}
                            onChange={() => onToggleRoom(family.id)}
                            aria-label={`Có phòng lưu trú cho ${family.name}`}
                            className="w-4 h-4 rounded accent-[#0E7C86] cursor-pointer shrink-0"
                          />
                          <BedDouble
                            className={`w-4 h-4 shrink-0 ${
                              family.hasRoom
                                ? 'text-[#0E7C86] dark:text-[#22B8C7]'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          />
                          <span
                            className={`text-xs font-medium whitespace-nowrap ${
                              family.hasRoom
                                ? 'text-[#0E7C86] dark:text-[#34D1DF] font-semibold'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Có phòng
                          </span>
                        </label>
                      ) : (
                        <div className="flex items-center gap-2 min-h-[28px] min-w-0">
                          <BedDouble
                            className={`w-4 h-4 shrink-0 ${
                              family.hasRoom
                                ? 'text-[#0E7C86] dark:text-[#22B8C7]'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          />
                          <span
                            className={`text-xs font-medium whitespace-nowrap ${
                              family.hasRoom
                                ? 'text-[#0E7C86] dark:text-[#34D1DF] font-semibold'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {family.hasRoom ? 'Có phòng lưu trú' : 'Không ở phòng'}
                          </span>
                        </div>
                      )}

                      {family.hasRoom ? (
                        isAdmin ? (
                          <div className="flex items-center gap-1 -mr-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onAdjustRooms(family.id, -1)}
                              disabled={fs.rooms <= 1}
                              aria-label={`Giảm số phòng của ${family.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="min-w-[24px] text-center text-base font-bold tabular-nums text-slate-900 dark:text-white">
                              {fs.rooms}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustRooms(family.id, 1)}
                              aria-label={`Tăng số phòng của ${family.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs text-slate-500 dark:text-slate-400 ml-0.5 pr-1 whitespace-nowrap">
                              phòng
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                            {fs.rooms} phòng
                          </span>
                        )
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                          Không chia lưu trú
                        </span>
                      )}
                    </div>

                    {/* Số liệu tiền của gia đình */}
                    <div className="mt-4 space-y-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Đã ứng vào quỹ</span>
                        <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatVND(fs.totalAdvanced)}
                        </span>
                      </div>
                      {summary.lodgingExpenses > 0 ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600 dark:text-slate-400">
                              Chi chung ({formatHeadcount(fs.headcount)} ĐN)
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                              {formatVND(fs.generalShare)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600 dark:text-slate-400">
                              Lưu trú ({fs.rooms > 0 ? `${fs.rooms} phòng` : 'không ở'})
                            </span>
                            <span
                              className={`tabular-nums ${
                                fs.rooms > 0
                                  ? 'font-medium text-[#0E7C86] dark:text-[#34D1DF]'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {formatVND(fs.lodgingShare)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-dashed border-slate-200 dark:border-slate-700/80">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Tổng phải chịu
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {formatVND(fs.fairShare)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600 dark:text-slate-400">
                            Phần phải chịu ({formatHeadcount(fs.headcount)} ĐN)
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                            {formatVND(fs.fairShare)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Kết quả thanh toán lại (màu + nhãn chữ rõ ràng) */}
                    <div
                      className={`mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2`}
                    >
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Thanh toán lại
                        </p>
                        <p
                          className={`text-sm font-semibold mt-0.5 ${
                            needsToPay
                              ? 'text-orange-700 dark:text-orange-400'
                              : getsRefund
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {needsToPay
                            ? 'Cần đóng thêm'
                            : getsRefund
                            ? 'Được hoàn lại'
                            : 'Đã cân bằng'}
                        </p>
                      </div>
                      <p
                        className={`text-xl font-bold tabular-nums ${
                          needsToPay
                            ? 'text-orange-600 dark:text-orange-400'
                            : getsRefund
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {needsToPay
                          ? `+${formatVND(roundedNet)}`
                          : getsRefund
                          ? `-${formatVND(Math.abs(roundedNet))}`
                          : '0đ'}
                      </p>
                    </div>

                    {/* Lịch sử ứng / trích tiền (thu gọn / mở rộng) */}
                    <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => toggleFamilyAdvances(family.id)}
                        className="w-full min-h-[44px] flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300 hover:text-[#0E7C86] dark:hover:text-[#22B8C7] transition-colors cursor-pointer"
                      >
                        <span className="font-medium truncate">
                          Lịch sử ứng / trích ({fs.advances.length}) ·{' '}
                          <span className="tabular-nums font-semibold">
                            {formatVND(fs.totalAdvanced)}
                          </span>
                        </span>
                        {isAdvancesExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </button>

                      {isAdvancesExpanded && (
                        <div className="mt-1 mb-2">
                          {fs.advances.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                              Gia đình chưa có giao dịch ứng hoặc trích quỹ nào.
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                              {fs.advances.map((adv) => {
                                const isWithdraw = adv.type === 'withdraw';
                                return (
                                  <div
                                    key={adv.id}
                                    className="py-2 flex items-start justify-between gap-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                        {isWithdraw ? 'Trích từ quỹ' : 'Ứng vào quỹ'}
                                        {adv.note ? ` · ${adv.note}` : ''}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                        {formatDateTime(adv.dateTime)}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <span
                                        className={`text-sm font-semibold tabular-nums mr-1 ${
                                          isWithdraw
                                            ? 'text-rose-600 dark:text-rose-400'
                                            : 'text-[#0E7C86] dark:text-[#22B8C7]'
                                        }`}
                                      >
                                        {isWithdraw
                                          ? `-${formatVND(adv.amount)}`
                                          : `+${formatVND(adv.amount)}`}
                                      </span>
                                      {isAdmin && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => onEditAdvance(adv)}
                                            aria-label="Sửa khoản ứng / trích"
                                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onDeleteAdvance(adv)}
                                            aria-label="Xóa khoản ứng / trích"
                                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Danh sách đồ đã mua (thu gọn / mở rộng) */}
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => toggleFamilyExpenses(family.id)}
                        className="w-full min-h-[44px] flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300 hover:text-[#0E7C86] dark:hover:text-[#22B8C7] transition-colors cursor-pointer"
                      >
                        <span className="font-medium truncate">
                          Khoản đã chi ({fs.expenses.length}) ·{' '}
                          <span className="tabular-nums font-semibold">
                            {formatVND(fs.totalPurchased)}
                          </span>
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-1 mb-2">
                          {fs.expenses.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                              Gia đình chưa ghi nhận khoản chi nào.
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                              {fs.expenses.map((item) => {
                                const cat = CATEGORY_MAP[item.category] || CATEGORY_MAP.other;
                                return (
                                  <div
                                    key={item.id}
                                    className="py-2 flex items-start justify-between gap-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                        {cat.emoji} {item.title}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                        SL {item.quantity} × {formatVND(item.unitPrice)} ·{' '}
                                        {formatDateTime(item.dateTime)}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums mr-1">
                                        {formatVND(item.quantity * item.unitPrice)}
                                      </span>
                                      {isAdmin && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => onEditExpense(item)}
                                            aria-label={`Sửa ${item.title}`}
                                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onDeleteExpense(item)}
                                            aria-label={`Xóa ${item.title}`}
                                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Nút thao tác nhanh (chỉ Admin mới thấy) */}
                  {isAdmin && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => onAddAdvance(family.id, 'advance')}
                        className="min-h-[44px] px-2 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#0E7C86] dark:text-[#34D1DF] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                        <span>Thêm ứng</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddAdvance(family.id, 'withdraw')}
                        className="min-h-[44px] px-2 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                        <span>Trích tiền</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddExpense(family.id)}
                        className="min-h-[44px] px-2 py-2 rounded-xl bg-orange-50 dark:bg-orange-950/60 hover:bg-orange-100 dark:hover:bg-orange-900/60 text-orange-700 dark:text-orange-300 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                        <span>Thêm chi</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* C. KHỐI TỔNG KẾT THANH TOÁN */}
      <section
        aria-label="Tổng kết thanh toán"
        className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Tổng kết thanh toán
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Tự động tính lại theo thời gian thực · Sao chép gửi nhóm Zalo / Messenger
            </p>
          </div>
          <button
            type="button"
            onClick={onShareSummary}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4" />
            <span>Chia sẻ kết quả</span>
          </button>
        </div>

        {/* Bảng tổng kết (responsive) */}
        {summary.familyStats.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:mx-0 px-5 sm:px-0">
            <table className="w-full min-w-[540px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-3">Gia đình</th>
                  <th className="py-3 px-2 text-right">Đầu người</th>
                  <th className="py-3 px-2 text-right">Đã ứng</th>
                  <th className="py-3 px-2 text-right">Phải chịu</th>
                  <th className="py-3 pl-3 text-right">Cần trả / Nhận lại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {summary.familyStats.map((fs) => {
                  const rounded = Math.round(fs.netBalance);
                  const pay = rounded > 500;
                  const refund = rounded < -500;
                  return (
                    <tr key={fs.family.id}>
                      <td className="py-3.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {fs.family.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {fs.family.adults} lớn · {fs.family.children} nhỏ
                          {fs.rooms > 0
                            ? ` · ${fs.rooms} phòng`
                            : summary.lodgingExpenses > 0
                            ? ' · Không phòng'
                            : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300 font-medium">
                        {formatHeadcount(fs.headcount)}
                      </td>
                      <td className="py-3.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {formatVND(fs.totalAdvanced)}
                      </td>
                      <td className="py-3.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        <div>{formatVND(fs.fairShare)}</div>
                        {summary.lodgingExpenses > 0 && fs.lodgingShare > 0 && (
                          <div className="text-[11px] text-[#0E7C86] dark:text-[#34D1DF]">
                            gồm {formatVND(fs.lodgingShare)} phòng
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 text-right tabular-nums">
                        <div
                          className={`font-bold ${
                            pay
                              ? 'text-orange-600 dark:text-orange-400'
                              : refund
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {pay
                            ? `+${formatVND(rounded)}`
                            : refund
                            ? `-${formatVND(Math.abs(rounded))}`
                            : '0đ'}
                        </div>
                        <div
                          className={`text-xs ${
                            pay
                              ? 'text-orange-700 dark:text-orange-300'
                              : refund
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {pay ? 'Cần đóng thêm' : refund ? 'Được hoàn lại' : 'Đã cân bằng'}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Gợi ý chuyển khoản tối ưu */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Gợi ý chuyển khoản tối ưu ({summary.transfers.length} giao dịch)
          </h3>

          {summary.transfers.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Mọi khoản thu chi hiện đã cân bằng, không cần chuyển khoản thêm.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.transfers.map((t, index) => (
                <div
                  key={`${t.from}-${t.to}-${index}`}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                    <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 tabular-nums w-5">
                      {index + 1}.
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {t.from}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {t.to}
                    </span>
                  </div>
                  <span className="text-base sm:text-lg font-bold text-[#0E7C86] dark:text-[#22B8C7] tabular-nums pl-7 sm:pl-0">
                    {formatVND(t.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
