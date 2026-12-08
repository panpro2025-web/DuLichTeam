import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  History,
  Image as ImageIcon,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, FUND_PAYER_ID, FUND_PAYER_LABEL } from '../constants';
import { Advance, AppState, Expense, ExpenseCategory, TripSummary } from '../types';
import {
  formatDateTime,
  formatHeadcount,
  formatVND,
  getSignedAdvanceAmount,
} from '../utils/calculations';

interface ExpensesViewProps {
  state: AppState;
  summary: TripSummary;
  isAdmin: boolean;
  initialCategoryFilter: ExpenseCategory | 'all';
  onClearInitialFilter: () => void;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onAddAdvance: () => void;
  onEditAdvance: (advance: Advance) => void;
  onDeleteAdvance: (advance: Advance) => void;
  onSetSettlement: (familyId: string, settled: boolean, netBalance: number) => void;
}

type SubTab = 'expenses' | 'advances' | 'logs' | 'settlements';
type SettlementFilter = 'all' | 'collect' | 'refund' | 'pending' | 'done';

export function ExpensesView({
  state,
  summary,
  isAdmin,
  initialCategoryFilter,
  onClearInitialFilter,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onAddAdvance,
  onEditAdvance,
  onDeleteAdvance,
  onSetSettlement,
}: ExpensesViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('expenses');
  const [settlementFilter, setSettlementFilter] = useState<SettlementFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [familyFilter, setFamilyFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>(
    initialCategoryFilter
  );
  const [dateFilter, setDateFilter] = useState<string>('');
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);

  // Sync if user jumped from HomeView donut chart
  const activeCategory =
    initialCategoryFilter !== 'all' ? initialCategoryFilter : categoryFilter;

  const handleCategoryChange = (val: ExpenseCategory | 'all') => {
    if (initialCategoryFilter !== 'all') onClearInitialFilter();
    setCategoryFilter(val);
  };

  const getFamily = (id: string) => state.families.find((f) => f.id === id);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.expenses]
      .filter((e) => {
        if (familyFilter !== 'all' && e.familyId !== familyFilter) return false;
        if (activeCategory !== 'all' && e.category !== activeCategory) return false;
        if (dateFilter && !e.dateTime.startsWith(dateFilter)) return false;
        if (q) {
          const famName =
            e.familyId === FUND_PAYER_ID
              ? FUND_PAYER_LABEL.toLowerCase()
              : getFamily(e.familyId)?.name.toLowerCase() || '';
          const match =
            e.title.toLowerCase().includes(q) ||
            e.note.toLowerCase().includes(q) ||
            famName.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [state.expenses, state.families, familyFilter, activeCategory, dateFilter, searchQuery]);

  const filteredAdvances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.advances]
      .filter((a) => {
        if (familyFilter !== 'all' && a.familyId !== familyFilter) return false;
        if (dateFilter && !a.dateTime.startsWith(dateFilter)) return false;
        if (q) {
          const famName = getFamily(a.familyId)?.name.toLowerCase() || '';
          const match = a.note.toLowerCase().includes(q) || famName.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [state.advances, state.families, familyFilter, dateFilter, searchQuery]);

  const filteredExpenseTotal = filteredExpenses.reduce(
    (sum, e) => sum + e.quantity * e.unitPrice,
    0
  );
  const filteredAdvanceTotal = filteredAdvances.reduce(
    (sum, a) => sum + getSignedAdvanceAmount(a),
    0
  );

  const hasFilters =
    searchQuery.trim() !== '' ||
    familyFilter !== 'all' ||
    activeCategory !== 'all' ||
    dateFilter !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setFamilyFilter('all');
    handleCategoryChange('all');
    setDateFilter('');
  };

  return (
    <div className="space-y-5">
      {/* Header & actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Quản lý chi tiêu
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Theo dõi toàn bộ khoản chi, tiền ứng và lịch sử thay đổi
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAddAdvance}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#0E7C86] dark:text-[#34D1DF] text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Khoản ứng</span>
            </button>
            <button
              type="button"
              onClick={onAddExpense}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Khoản chi</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Chế độ xem chi tiêu"
        className="grid grid-cols-2 sm:inline-flex gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-2xl w-full sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'expenses'}
          onClick={() => setSubTab('expenses')}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'expenses'
              ? 'bg-white dark:bg-[#131E24] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span>Chi ({state.expenses.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'advances'}
          onClick={() => setSubTab('advances')}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'advances'
              ? 'bg-white dark:bg-[#131E24] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span>Ứng / Trích ({state.advances.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'logs'}
          onClick={() => setSubTab('logs')}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'logs'
              ? 'bg-white dark:bg-[#131E24] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <History className="w-4 h-4 shrink-0" />
          <span>Nhật ký</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'settlements'}
          onClick={() => setSubTab('settlements')}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'settlements'
              ? 'bg-white dark:bg-[#131E24] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Thu / Hoàn trả</span>
        </button>
      </div>

      {/* Bộ lọc & tìm kiếm (cho tab Chi và Ứng / Trích) */}
      {(subTab === 'expenses' || subTab === 'advances') && (
        <div className="bg-white dark:bg-[#131E24] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên món, ghi chú, gia đình..."
                aria-label="Tìm kiếm khoản chi tiêu"
                className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={familyFilter}
                onChange={(e) => setFamilyFilter(e.target.value)}
                aria-label="Lọc theo gia đình"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              >
                <option value="all">Tất cả nguồn chi / gia đình</option>
                {subTab === 'expenses' && (
                  <option value={FUND_PAYER_ID}>{FUND_PAYER_LABEL}</option>
                )}
                {state.families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Lọc theo ngày"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
          </div>

          {subTab === 'expenses' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => handleCategoryChange('all')}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeCategory === 'all'
                    ? 'bg-[#0E7C86] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Tất cả danh mục
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleCategoryChange(cat.key)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeCategory === cat.key
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat.emoji} {cat.label}
                </button>
              ))}
            </div>
          )}

          {hasFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-sm">
              <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                Đang hiện{' '}
                <strong className="text-slate-900 dark:text-white">
                  {subTab === 'expenses' ? filteredExpenses.length : filteredAdvances.length}
                </strong>{' '}
                khoản · Tổng{' '}
                <strong className="text-[#0E7C86] dark:text-[#22B8C7]">
                  {formatVND(subTab === 'expenses' ? filteredExpenseTotal : filteredAdvanceTotal)}
                </strong>
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-orange-600 dark:text-orange-400 font-semibold hover:underline cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: DANH SÁCH KHOẢN MUA */}
      {subTab === 'expenses' && (
        <div className="bg-white dark:bg-[#131E24] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {filteredExpenses.length === 0 ? (
            <div className="p-10 sm:p-14 text-center">
              <svg
                className="w-20 h-20 mx-auto mb-4 text-slate-300 dark:text-slate-700"
                viewBox="0 0 80 80"
                fill="none"
                aria-hidden="true"
              >
                <rect x="16" y="10" width="48" height="60" rx="8" stroke="currentColor" strokeWidth="3" />
                <path d="M26 26H54M26 38H48M26 50H40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
                {hasFilters
                  ? 'Không tìm thấy khoản chi nào phù hợp'
                  : isAdmin
                  ? 'Chưa có khoản chi nào, bấm + để thêm'
                  : 'Chưa có khoản chi tiêu nào'}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {hasFilters
                  ? 'Thử xóa bộ lọc hoặc tìm từ khóa khác.'
                  : 'Ghi lại tiền xăng, ăn uống, vé tham quan để tự động chia theo đầu người.'}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 min-h-[44px] px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              ) : isAdmin ? (
                <button
                  type="button"
                  onClick={onAddExpense}
                  className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0E7C86] text-white text-sm font-semibold hover:bg-[#0C636C] cursor-pointer"
                >
                  Thêm khoản chi
                </button>
              ) : null}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredExpenses.map((exp) => {
                const cat = CATEGORY_MAP[exp.category] || CATEGORY_MAP.other;
                const fam = getFamily(exp.familyId);
                const total = exp.quantity * exp.unitPrice;
                return (
                  <div
                    key={exp.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`w-11 h-11 rounded-2xl ${cat.softBg} flex items-center justify-center text-xl shrink-0 mt-0.5`}
                        aria-hidden="true"
                      >
                        {cat.emoji}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                          {exp.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {cat.label} ·{' '}
                          {exp.familyId === FUND_PAYER_ID
                            ? FUND_PAYER_LABEL
                            : fam
                            ? fam.name
                            : 'Không rõ'}{' '}
                          · {formatDateTime(exp.dateTime)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          SL {exp.quantity} × {formatVND(exp.unitPrice)}
                          {exp.note ? ` · ${exp.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 pl-14 sm:pl-0 shrink-0">
                      <span className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums mr-1">
                        {formatVND(total)}
                      </span>
                      {exp.receiptImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImage({ src: exp.receiptImage!, title: exp.title })
                          }
                          aria-label={`Xem hóa đơn ${exp.title}`}
                          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#0E7C86] dark:text-[#22B8C7] hover:bg-teal-50 dark:hover:bg-teal-950/50 cursor-pointer"
                        >
                          <ImageIcon className="w-5 h-5" />
                        </button>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditExpense(exp)}
                            aria-label={`Sửa ${exp.title}`}
                            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(exp)}
                            aria-label={`Xóa ${exp.title}`}
                            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* TAB 2: DANH SÁCH KHOẢN ỨNG */}
      {subTab === 'advances' && (
        <div className="bg-white dark:bg-[#131E24] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {filteredAdvances.length === 0 ? (
            <div className="p-10 sm:p-14 text-center">
              <p className="text-4xl mb-3" aria-hidden="true">
                💰
              </p>
              <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
                {hasFilters
                  ? 'Không tìm thấy khoản ứng nào phù hợp'
                  : isAdmin
                  ? 'Chưa có khoản ứng nào, bấm + để thêm'
                  : 'Chưa có khoản ứng / trích quỹ nào'}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              ) : isAdmin ? (
                <button
                  type="button"
                  onClick={onAddAdvance}
                  className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0E7C86] text-white text-sm font-semibold hover:bg-[#0C636C] cursor-pointer"
                >
                  Thêm khoản ứng
                </button>
              ) : null}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAdvances.map((adv) => {
                const fam = getFamily(adv.familyId);
                const isWithdraw = adv.type === 'withdraw';
                return (
                  <div
                    key={adv.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-display font-bold text-sm shrink-0"
                        style={{ backgroundColor: fam?.color || '#64748B' }}
                      >
                        {fam?.avatarText || 'GD'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          {fam ? fam.name : 'Gia đình đã xóa'}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                          <span
                            className={`font-semibold ${
                              isWithdraw
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#0E7C86] dark:text-[#22B8C7]'
                            }`}
                          >
                            {isWithdraw ? 'Trích từ quỹ' : 'Ứng vào quỹ'}
                          </span>
                          {' · '}
                          {formatDateTime(adv.dateTime)}
                          {adv.note ? ` · ${adv.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 pl-14 sm:pl-0 shrink-0">
                      <span
                        className={`text-base sm:text-lg font-bold tabular-nums mr-1 ${
                          isWithdraw
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[#0E7C86] dark:text-[#22B8C7]'
                        }`}
                      >
                        {isWithdraw ? `-${formatVND(adv.amount)}` : `+${formatVND(adv.amount)}`}
                      </span>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditAdvance(adv)}
                            aria-label={isWithdraw ? 'Sửa khoản trích quỹ' : 'Sửa khoản ứng'}
                            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAdvance(adv)}
                            aria-label={isWithdraw ? 'Xóa khoản trích quỹ' : 'Xóa khoản ứng'}
                            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* TAB 3: NHẬT KÝ THAY ĐỔI */}
      {subTab === 'logs' && (
        <div className="bg-white dark:bg-[#131E24] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {state.logs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Chưa có lịch sử thay đổi nào.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.logs.map((log) => {
                const actionLabel =
                  log.action === 'add'
                    ? 'Thêm mới'
                    : log.action === 'edit'
                    ? 'Chỉnh sửa'
                    : log.action === 'delete'
                    ? 'Đã xóa'
                    : log.action === 'settings'
                    ? 'Cài đặt'
                    : 'Hệ thống';
                const actionClass =
                  log.action === 'add'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : log.action === 'delete'
                    ? 'text-rose-600 dark:text-rose-400'
                    : log.action === 'edit'
                    ? 'text-[#0E7C86] dark:text-[#22B8C7]'
                    : 'text-slate-600 dark:text-slate-400';

                return (
                  <div key={log.id} className="p-4 sm:px-5 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-semibold ${actionClass}`}>{actionLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTime(log.timestamp)}</span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {log.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DANH SÁCH THU TIỀN / HOÀN TRẢ TỪNG GIA ĐÌNH */}
      {subTab === 'settlements' && (() => {
        const THRESHOLD = 500;
        const settlementsMap = state.settlements || {};
        const items = summary.familyStats.map((fs) => {
          const rounded = Math.round(fs.netBalance);
          const kind: 'collect' | 'refund' | 'even' =
            rounded > THRESHOLD ? 'collect' : rounded < -THRESHOLD ? 'refund' : 'even';
          const rec = settlementsMap[fs.family.id];
          const isSettled = kind === 'even' ? true : Boolean(rec?.settled);
          const amountChanged =
            kind !== 'even' &&
            Boolean(rec?.settled) &&
            typeof rec?.amount === 'number' &&
            Math.abs(rounded - rec.amount) > THRESHOLD;
          return { fs, rounded, kind, rec, isSettled, amountChanged };
        });

        const collectItems = items.filter((i) => i.kind === 'collect');
        const refundItems = items.filter((i) => i.kind === 'refund');
        const evenItems = items.filter((i) => i.kind === 'even');

        const totalToCollect = collectItems.reduce((s, i) => s + i.rounded, 0);
        const collectedCount = collectItems.filter((i) => i.isSettled).length;
        const totalToRefund = refundItems.reduce((s, i) => s + Math.abs(i.rounded), 0);
        const refundedCount = refundItems.filter((i) => i.isSettled).length;

        const filteredItems = items
          .filter((i) => {
            if (settlementFilter === 'collect') return i.kind === 'collect';
            if (settlementFilter === 'refund') return i.kind === 'refund';
            if (settlementFilter === 'pending') return i.kind !== 'even' && !i.isSettled;
            if (settlementFilter === 'done') return i.kind !== 'even' && i.isSettled;
            return true;
          })
          .sort((a, b) => {
            // Ưu tiên: chưa xử lý → đã xử lý → cân bằng
            const rank = (x: typeof a) =>
              x.kind === 'even' ? 2 : x.isSettled ? 1 : 0;
            const rDiff = rank(a) - rank(b);
            if (rDiff !== 0) return rDiff;
            return Math.abs(b.rounded) - Math.abs(a.rounded);
          });

        const filterButtons: { key: SettlementFilter; label: string }[] = [
          { key: 'all', label: `Tất cả (${items.length})` },
          { key: 'collect', label: `Cần thu (${collectItems.length})` },
          { key: 'refund', label: `Hoàn trả (${refundItems.length})` },
          {
            key: 'pending',
            label: `Chưa xong (${items.filter((i) => i.kind !== 'even' && !i.isSettled).length})`,
          },
          {
            key: 'done',
            label: `Đã xong (${items.filter((i) => i.kind !== 'even' && i.isSettled).length})`,
          },
        ];

        return (
          <div className="space-y-4">
            {/* 3 thẻ tóm tắt tiến độ thu / hoàn trả */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white dark:bg-[#131E24] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tổng cần thu thêm
                </p>
                <p className="text-xl font-bold text-orange-600 dark:text-orange-400 tabular-nums mt-1">
                  {formatVND(totalToCollect)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  Đã thu {collectedCount}/{collectItems.length} gia đình
                </p>
              </div>
              <div className="bg-white dark:bg-[#131E24] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tổng cần hoàn trả
                </p>
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                  {formatVND(totalToRefund)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  Đã hoàn trả {refundedCount}/{refundItems.length} gia đình
                </p>
              </div>
              <div className="bg-white dark:bg-[#131E24] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Đã cân bằng (0đ)
                </p>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {evenItems.length} gia đình
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isAdmin ? 'Bấm nút bên dưới để cập nhật' : 'Chế độ chỉ xem (Gia đình)'}
                </p>
              </div>
            </div>

            {/* Bộ lọc trạng thái */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filterButtons.map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setSettlementFilter(btn.key)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settlementFilter === btn.key
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-white dark:bg-[#131E24] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* Danh sách từng gia đình */}
            <div className="bg-white dark:bg-[#131E24] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              {filteredItems.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Không có gia đình nào trong mục này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredItems.map(({ fs, rounded, kind, rec, isSettled, amountChanged }) => (
                    <div
                      key={fs.family.id}
                      className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                        kind !== 'even' && isSettled
                          ? 'bg-slate-50/60 dark:bg-slate-900/25'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5"
                          style={{ backgroundColor: fs.family.color }}
                        >
                          {fs.family.avatarText}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug truncate">
                            {fs.family.name}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {formatHeadcount(fs.headcount)} ĐN
                            {fs.rooms > 0 ? ` · ${fs.rooms} phòng` : ''} · Đã ứng{' '}
                            {formatVND(fs.totalAdvanced)} · Phải chịu {formatVND(fs.fairShare)}
                          </p>
                          {kind !== 'even' && isSettled && rec?.settledAt && (
                            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {kind === 'collect' ? 'Đã thu' : 'Đã hoàn trả'} lúc{' '}
                                {formatDateTime(rec.settledAt)}
                              </span>
                            </p>
                          )}
                          {amountChanged && typeof rec?.amount === 'number' && (
                            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 tabular-nums">
                              Lưu ý: Số tiền đã thay đổi (lúc xác nhận là{' '}
                              {formatVND(Math.abs(rec.amount))})
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-3 pl-13 lg:pl-0 shrink-0">
                        <div className="sm:text-right tabular-nums">
                          <p
                            className={`text-base sm:text-lg font-bold ${
                              kind === 'collect'
                                ? 'text-orange-600 dark:text-orange-400'
                                : kind === 'refund'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {kind === 'collect'
                              ? `+${formatVND(rounded)}`
                              : kind === 'refund'
                              ? `-${formatVND(Math.abs(rounded))}`
                              : '0đ'}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {kind === 'collect'
                              ? 'Cần thu thêm'
                              : kind === 'refund'
                              ? 'Cần hoàn trả'
                              : 'Đã cân bằng'}
                          </p>
                        </div>

                        {kind === 'even' ? (
                          <span className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Đã cân bằng</span>
                          </span>
                        ) : isAdmin ? (
                          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 self-start sm:self-center">
                            <button
                              type="button"
                              onClick={() =>
                                onSetSettlement(fs.family.id, false, fs.netBalance)
                              }
                              aria-pressed={!isSettled}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                                !isSettled
                                  ? 'bg-amber-500 text-white shadow-sm'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>{kind === 'collect' ? 'Chưa thu' : 'Chưa hoàn trả'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetSettlement(fs.family.id, true, fs.netBalance)
                              }
                              aria-pressed={isSettled}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                                isSettled
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{kind === 'collect' ? 'Đã thu' : 'Đã hoàn trả'}</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center ${
                              isSettled
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70'
                            }`}
                          >
                            {isSettled ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {kind === 'collect'
                                ? isSettled
                                  ? 'Đã thu'
                                  : 'Chưa thu'
                                : isSettled
                                ? 'Đã hoàn trả'
                                : 'Chưa hoàn trả'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Xem phóng to ảnh hóa đơn */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Ảnh hóa đơn"
        >
          <div
            className="bg-white dark:bg-[#131E24] rounded-3xl max-w-xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Hóa đơn: {previewImage.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Đóng ảnh"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewImage.src}
              alt={`Ảnh hóa đơn ${previewImage.title}`}
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-100 dark:bg-slate-900"
            />
          </div>
        </div>
      )}
    </div>
  );
}
