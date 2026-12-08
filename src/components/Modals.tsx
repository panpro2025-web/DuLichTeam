import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  LocateFixed,
  Lock,
  MapPin,
  Receipt,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { CATEGORIES, FAMILY_COLORS, FUND_PAYER_ID, FUND_PAYER_LABEL } from '../constants';
import {
  Advance,
  Expense,
  ExpenseCategory,
  Family,
  ItineraryItem,
  ItineraryStopType,
} from '../types';
import {
  compressImageFile,
  createId,
  formatVND,
  getInitials,
  getNowLocalInput,
} from '../utils/calculations';

/* ======================== QUICK ADD SHEET ======================== */
interface QuickAddModalProps {
  onClose: () => void;
  onChooseExpense: () => void;
  onChooseAdvance: () => void;
  onChooseFamily: () => void;
  onChooseItinerary: () => void;
}

export function QuickAddModal({
  onClose,
  onChooseExpense,
  onChooseAdvance,
  onChooseFamily,
  onChooseItinerary,
}: QuickAddModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thêm mới nhanh"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-sm p-5 pb-7 sm:p-6 space-y-3 border border-slate-200 dark:border-slate-800"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden mb-2" />
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Thêm mới nhanh</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onChooseExpense}
          className="w-full min-h-[62px] px-4 py-3 rounded-2xl bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 dark:hover:bg-orange-900/50 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
        >
          <span className="w-11 h-11 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </span>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">Thêm khoản chi</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Ăn uống, xăng xe, lưu trú, vé tham quan...
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onChooseAdvance}
          className="w-full min-h-[62px] px-4 py-3 rounded-2xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/50 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
        >
          <span className="w-11 h-11 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </span>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">Thêm khoản ứng</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Ghi nhận tiền gia đình đã đóng vào quỹ chung
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onChooseFamily}
          className="w-full min-h-[62px] px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
        >
          <span className="w-11 h-11 rounded-xl bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </span>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">Thêm gia đình</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Thêm nhà mới tham gia chuyến đi
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onChooseItinerary}
          className="w-full min-h-[62px] px-4 py-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
        >
          <span className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </span>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">Thêm chặng lộ trình</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Thời gian, địa điểm, định vị bản đồ
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}

/* ======================== FAMILY MODAL ======================== */
interface FamilyModalProps {
  initial: Family | null;
  onClose: () => void;
  onSave: (family: Family, isEdit: boolean) => void;
}

export function FamilyModal({ initial, onClose, onSave }: FamilyModalProps) {
  const [name, setName] = useState(initial?.name || '');
  const [adults, setAdults] = useState(String(initial?.adults ?? 2));
  const [children, setChildren] = useState(String(initial?.children ?? 0));
  const [hasRoom, setHasRoom] = useState(Boolean(initial?.hasRoom));
  const [rooms, setRooms] = useState(String(initial?.hasRoom ? Math.max(1, initial?.rooms ?? 1) : 1));
  const [color, setColor] = useState(initial?.color || FAMILY_COLORS[0].hex);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên gia đình.');
      return;
    }
    const a = Number(adults);
    const c = Number(children);
    if (!Number.isInteger(a) || a < 0 || !Number.isInteger(c) || c < 0) {
      setError('Số người phải là số nguyên không âm.');
      return;
    }
    if (a === 0 && c === 0) {
      setError('Gia đình cần có ít nhất 1 thành viên.');
      return;
    }
    const r = hasRoom ? Number(rooms) : 0;
    if (hasRoom && (!Number.isInteger(r) || r < 1 || r > 20)) {
      setError('Số lượng phòng phải từ 1 đến 20.');
      return;
    }

    onSave(
      {
        id: initial?.id || createId('fam'),
        name: name.trim(),
        adults: a,
        children: c,
        hasRoom,
        rooms: r,
        color,
        avatarText: getInitials(name.trim()),
      },
      Boolean(initial)
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Sửa thông tin gia đình' : 'Thêm gia đình mới'}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-6 space-y-4 border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {initial ? 'Sửa thông tin gia đình' : 'Thêm gia đình mới'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Tên gia đình *
          </label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Gia đình Anh Hùng"
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Số người lớn
            </label>
            <input
              type="number"
              min="0"
              max="30"
              value={adults}
              onChange={(e) => setAdults(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Số trẻ nhỏ
            </label>
            <input
              type="number"
              min="0"
              max="30"
              value={children}
              onChange={(e) => setChildren(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
          <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Có phòng lưu trú
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chỉ gia đình được chọn mới chia tiền mục Lưu trú
              </p>
            </div>
            <input
              type="checkbox"
              checked={hasRoom}
              onChange={(e) => setHasRoom(e.target.checked)}
              className="w-5 h-5 rounded accent-[#0E7C86] cursor-pointer shrink-0"
            />
          </label>
          {hasRoom && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Số lượng phòng
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={rooms}
                onChange={(e) => setRooms(e.target.value)}
                className="w-24 min-h-[42px] px-3 text-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Màu đại diện
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {FAMILY_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                aria-label={c.name}
                className={`w-10 h-10 rounded-full cursor-pointer transition-transform ${
                  color === c.hex
                    ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#131E24]'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        {error && (
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="min-h-[48px] rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white font-semibold text-base cursor-pointer"
          >
            {initial ? 'Cập nhật' : 'Thêm gia đình'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ======================== ADVANCE MODAL ======================== */
interface AdvanceModalProps {
  initial: Advance | null;
  defaultFamilyId?: string;
  defaultType?: 'advance' | 'withdraw';
  families: Family[];
  onClose: () => void;
  onSave: (advance: Advance, isEdit: boolean) => void;
}

export function AdvanceModal({
  initial,
  defaultFamilyId,
  defaultType = 'advance',
  families,
  onClose,
  onSave,
}: AdvanceModalProps) {
  const [txType, setTxType] = useState<'advance' | 'withdraw'>(
    initial?.type || defaultType
  );
  const [familyId, setFamilyId] = useState(
    initial?.familyId || defaultFamilyId || families[0]?.id || ''
  );
  const [amountText, setAmountText] = useState(
    initial?.amount ? String(initial.amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''
  );
  const [dateTime, setDateTime] = useState(initial?.dateTime || getNowLocalInput());
  const [note, setNote] = useState(initial?.note || '');
  const [error, setError] = useState('');

  const isWithdraw = txType === 'withdraw';
  const quickAmounts = [500000, 1000000, 2000000, 3000000];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) {
      setError('Vui lòng chọn gia đình.');
      return;
    }
    const numericAmount = Number(amountText.replace(/\D/g, ''));
    if (!numericAmount || numericAmount <= 0) {
      setError(
        isWithdraw
          ? 'Vui lòng nhập số tiền trích ra lớn hơn 0đ.'
          : 'Vui lòng nhập số tiền ứng lớn hơn 0đ.'
      );
      return;
    }

    onSave(
      {
        id: initial?.id || createId('adv'),
        familyId,
        amount: numericAmount,
        type: txType,
        dateTime: dateTime || getNowLocalInput(),
        note: note.trim(),
      },
      Boolean(initial)
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={
        initial
          ? isWithdraw
            ? 'Sửa khoản trích tiền từ quỹ'
            : 'Sửa khoản ứng tiền'
          : isWithdraw
          ? 'Trích tiền từ quỹ'
          : 'Thêm khoản ứng tiền'
      }
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-6 space-y-4 border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {initial
              ? isWithdraw
                ? 'Sửa khoản trích quỹ'
                : 'Sửa khoản ứng tiền'
              : isWithdraw
              ? 'Trích tiền từ quỹ'
              : 'Thêm khoản ứng tiền'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chuyển đổi Ứng vào quỹ / Trích từ quỹ */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setTxType('advance')}
            className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
              !isWithdraw
                ? 'bg-[#0E7C86] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            + Ứng vào quỹ
          </button>
          <button
            type="button"
            onClick={() => setTxType('withdraw')}
            className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isWithdraw
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            − Trích từ quỹ
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed -mt-1">
          {isWithdraw
            ? 'Lấy tiền từ quỹ chung ra (trừ vào tiền đã ứng của gia đình và tổng quỹ chung).'
            : 'Nộp thêm tiền vào quỹ chung (cộng vào tiền đã ứng của gia đình và tổng quỹ chung).'}
        </p>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            {isWithdraw ? 'Gia đình nhận tiền trích *' : 'Gia đình ứng *'}
          </label>
          <select
            value={familyId}
            onChange={(e) => setFamilyId(e.target.value)}
            className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            {isWithdraw ? 'Số tiền trích ra (VNĐ) *' : 'Số tiền ứng (VNĐ) *'}
          </label>
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={amountText}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '');
              setAmountText(digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '');
              setError('');
            }}
            placeholder={isWithdraw ? 'VD: 500.000' : 'VD: 2.000.000'}
            className={`w-full min-h-[50px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xl font-bold tabular-nums focus:outline-none focus:ring-2 ${
              isWithdraw
                ? 'text-rose-600 dark:text-rose-400 focus:ring-rose-500'
                : 'text-[#0E7C86] dark:text-[#22B8C7] focus:ring-[#0E7C86]'
            }`}
          />
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {quickAmounts.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() =>
                  setAmountText(String(amt).replace(/\B(?=(\d{3})+(?!\d))/g, '.'))
                }
                className="min-h-[36px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums cursor-pointer"
              >
                {amt / 1000000}tr
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Ngày giờ
          </label>
          <input
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isWithdraw
                ? 'VD: Lấy tiền mặt từ quỹ đi chợ / rút bớt'
                : 'VD: Chuyển khoản vào quỹ Anh Nam'
            }
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        {error && (
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            className={`min-h-[48px] rounded-xl text-white font-semibold text-base cursor-pointer ${
              isWithdraw
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#0E7C86] hover:bg-[#0C636C]'
            }`}
          >
            {initial
              ? 'Lưu thay đổi'
              : isWithdraw
              ? 'Lưu trích tiền'
              : 'Lưu khoản ứng'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ======================== EXPENSE MODAL ======================== */
interface ExpenseModalProps {
  initial: Expense | null;
  defaultFamilyId?: string;
  families: Family[];
  onClose: () => void;
  onSave: (expense: Expense, isEdit: boolean, alsoCountAsAdvance?: boolean) => void;
}

export function ExpenseModal({
  initial,
  defaultFamilyId,
  families,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const [title, setTitle] = useState(initial?.title || '');
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [unitPriceText, setUnitPriceText] = useState(
    initial?.unitPrice
      ? String(initial.unitPrice).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      : ''
  );
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category || 'food');
  const [familyId, setFamilyId] = useState(
    initial?.familyId || defaultFamilyId || FUND_PAYER_ID
  );
  const isPaidFromFund = familyId === FUND_PAYER_ID;
  const [dateTime, setDateTime] = useState(initial?.dateTime || getNowLocalInput());
  const [note, setNote] = useState(initial?.note || '');
  const [receiptImage, setReceiptImage] = useState(initial?.receiptImage || '');
  const [alsoAdvance, setAlsoAdvance] = useState(false);
  const [error, setError] = useState('');

  const numericQty = Number(quantity) || 0;
  const numericUnit = Number(unitPriceText.replace(/\D/g, '')) || 0;
  const lineTotal = numericQty * numericUnit;

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 900, 0.72);
      setReceiptImage(dataUrl);
      setError('');
    } catch {
      setError('Không thể tải ảnh hóa đơn. Vui lòng thử ảnh khác.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tên món hoặc dịch vụ.');
      return;
    }
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      setError('Số lượng phải lớn hơn 0.');
      return;
    }
    if (!numericUnit || numericUnit <= 0) {
      setError('Đơn giá phải lớn hơn 0đ.');
      return;
    }
    if (!familyId) {
      setError('Vui lòng chọn người / nguồn chi trả.');
      return;
    }

    onSave(
      {
        id: initial?.id || createId('exp'),
        title: title.trim(),
        quantity: numericQty,
        unitPrice: numericUnit,
        category,
        familyId,
        dateTime: dateTime || getNowLocalInput(),
        note: note.trim(),
        receiptImage: receiptImage || undefined,
      },
      Boolean(initial),
      !initial && !isPaidFromFund && alsoAdvance
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Sửa khoản chi' : 'Thêm khoản chi'}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg p-5 sm:p-6 space-y-4 border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {initial ? 'Sửa khoản chi' : 'Thêm khoản chi'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Tên món / dịch vụ *
          </label>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Ăn trưa cơm niêu, đổ xăng, mua vé..."
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Số lượng *
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
          <div className="col-span-8">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Đơn giá (VNĐ) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={unitPriceText}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setUnitPriceText(
                  digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''
                );
              }}
              placeholder="VD: 250.000"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
        </div>

        {/* Thành tiền tự động */}
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Thành tiền tự tính
          </span>
          <span className="text-lg font-bold text-[#EA580C] dark:text-orange-400 tabular-nums">
            {formatVND(lineTotal)}
          </span>
        </div>

        {/* Danh mục */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Danh mục
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 border transition-colors cursor-pointer ${
                  category === cat.key
                    ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span aria-hidden="true">{cat.emoji}</span>
                <span className="truncate">{cat.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Người chi trả *
            </label>
            <select
              value={familyId}
              onChange={(e) => {
                const next = e.target.value;
                setFamilyId(next);
                if (next === FUND_PAYER_ID) setAlsoAdvance(false);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            >
              <option value={FUND_PAYER_ID}>{FUND_PAYER_LABEL}</option>
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Ngày giờ
            </label>
            <input
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
        </div>

        {/* Tùy chọn cộng vào tiền ứng nếu gia đình tự trả bằng tiền túi */}
        {!initial && !isPaidFromFund && (
          <label className="flex items-start gap-3 p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 cursor-pointer">
            <input
              type="checkbox"
              checked={alsoAdvance}
              onChange={(e) => setAlsoAdvance(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#0E7C86]"
            />
            <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-snug">
              <strong>Tự trả tiền túi:</strong> Ghi nhận thêm khoản này vào tiền đã ứng của gia
              đình chi trả. (Bỏ tick nếu lấy từ quỹ chung.)
            </span>
          </label>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú (tùy chọn)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Quán gần hồ Xuân Hương"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        {/* Ảnh hóa đơn */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Ảnh hóa đơn (tùy chọn)
          </label>
          {receiptImage ? (
            <div className="flex items-center gap-3">
              <img
                src={receiptImage}
                alt="Hóa đơn xem trước"
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => setReceiptImage('')}
                className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa ảnh</span>
              </button>
            </div>
          ) : (
            <label className="min-h-[44px] px-4 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>Chụp / chọn ảnh hóa đơn</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleReceiptUpload}
                className="hidden"
              />
            </label>
          )}
        </div>

        {error && (
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="min-h-[48px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-base cursor-pointer"
          >
            {initial ? 'Lưu thay đổi' : 'Lưu khoản chi'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ======================== ITINERARY MODAL ======================== */
interface ItineraryModalProps {
  initial: ItineraryItem | null;
  defaultDate?: string; // YYYY-MM-DD
  onClose: () => void;
  onSave: (item: ItineraryItem, isEdit: boolean) => void;
}

export function ItineraryModal({ initial, defaultDate, onClose, onSave }: ItineraryModalProps) {
  const [stopType, setStopType] = useState<ItineraryStopType>(initial?.stopType || 'stop');
  const [title, setTitle] = useState(initial?.title || '');
  const [startTime, setStartTime] = useState(
    initial?.startTime || (defaultDate ? `${defaultDate}T08:00` : getNowLocalInput())
  );
  const [endTime, setEndTime] = useState(initial?.endTime || '');
  const [location, setLocation] = useState(initial?.location || '');
  const [mapLink, setMapLink] = useState(initial?.mapLink || '');
  const [note, setNote] = useState(initial?.note || '');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ lấy định vị GPS.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setMapLink(`https://www.google.com/maps?q=${lat},${lng}`);
        if (!location.trim()) {
          setLocation(`${lat}, ${lng}`);
        }
        setLocating(false);
      },
      () => {
        setError('Không lấy được vị trí hiện tại. Bạn có thể dán link Google Maps hoặc nhập địa chỉ.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tên chặng hoặc hoạt động.');
      return;
    }
    if (!startTime) {
      setError('Vui lòng chọn thời gian bắt đầu.');
      return;
    }
    if (endTime && endTime < startTime) {
      setError('Thời gian kết thúc không thể trước thời gian bắt đầu.');
      return;
    }
    if (!location.trim()) {
      setError('Vui lòng nhập địa điểm.');
      return;
    }

    onSave(
      {
        id: initial?.id || createId('iti'),
        title: title.trim(),
        startTime,
        endTime: endTime || undefined,
        location: location.trim(),
        mapLink: mapLink.trim() || undefined,
        note: note.trim() || undefined,
        stopType,
      },
      Boolean(initial)
    );
  };

  const typeOptions: { key: ItineraryStopType; label: string; activeClass: string }[] = [
    { key: 'start', label: 'Bắt đầu', activeClass: 'bg-emerald-600 text-white shadow-sm' },
    { key: 'stop', label: 'Điểm dừng', activeClass: 'bg-[#0E7C86] text-white shadow-sm' },
    { key: 'end', label: 'Kết thúc', activeClass: 'bg-[#EA580C] text-white shadow-sm' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Sửa chặng lộ trình' : 'Thêm chặng lộ trình'}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg p-5 sm:p-6 space-y-4 border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {initial ? 'Sửa chặng lộ trình' : 'Thêm chặng lộ trình'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Loại mốc lộ trình */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {typeOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setStopType(opt.key)}
              className={`min-h-[42px] px-2 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                stopType === opt.key
                  ? opt.activeClass
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Tên chặng / hoạt động *
          </label>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Tập trung xuất phát, Ăn trưa, Nhận phòng..."
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Bắt đầu *
            </label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Kết thúc (tùy chọn)
            </label>
            <input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Địa điểm / địa chỉ *
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="VD: Thác Datanla, Phường 3, TP. Đà Lạt"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Định vị / link Google Maps (tùy chọn)
            </label>
            <button
              type="button"
              onClick={handleGetCurrentLocation}
              disabled={locating}
              className="text-xs font-semibold text-[#0E7C86] dark:text-[#22B8C7] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{locating ? 'Đang lấy...' : 'Lấy vị trí hiện tại'}</span>
            </button>
          </div>
          <input
            type="text"
            value={mapLink}
            onChange={(e) => setMapLink(e.target.value)}
            placeholder="Dán link Google Maps hoặc tọa độ (vd: 11.901, 108.449)"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Nếu để trống, nút Định vị sẽ tự tìm theo tên địa điểm trên Google Maps.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú (tùy chọn)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Mang áo khoác, đặt bàn trước 30 phút..."
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        {error && (
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="min-h-[48px] rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white font-semibold text-base cursor-pointer"
          >
            {initial ? 'Lưu thay đổi' : 'Lưu chặng'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ======================== ADMIN PIN MODAL ======================== */
interface AdminPinModalProps {
  expectedPin: string;
  isGoogleAdminSignedIn: boolean;
  signedInEmail?: string | null;
  authBusy?: boolean;
  authError?: string;
  onGoogleSignIn: () => void;
  onSignOutGoogle?: () => void;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminPinModal({
  expectedPin,
  isGoogleAdminSignedIn,
  signedInEmail,
  authBusy = false,
  authError = '',
  onGoogleSignIn,
  onSignOutGoogle,
  onClose,
  onSuccess,
}: AdminPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isGoogleAdminSignedIn) {
      onGoogleSignIn();
      return;
    }
    if (pin.trim() === expectedPin) {
      onSuccess();
    } else {
      setError('Mã PIN chưa đúng. Vui lòng thử lại.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Đăng nhập quản trị Admin"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-sm p-6 space-y-4 border border-slate-200 dark:border-slate-800"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-[#22B8C7] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Đăng nhập Admin
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isGoogleAdminSignedIn
                  ? 'Nhập mã PIN để mở khóa chỉnh sửa'
                  : 'Xác thực Google để lưu & đồng bộ đám mây'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isGoogleAdminSignedIn ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Mọi người trong nhóm có thể xem dữ liệu trực tiếp mà không cần đăng nhập. Riêng
              quyền <strong>thêm / sửa / xóa</strong> cần đăng nhập đúng tài khoản Google quản trị
              viên để đồng bộ an toàn lên đám mây.
            </p>

            {signedInEmail && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                Tài khoản <strong>{signedInEmail}</strong> không có quyền Admin. Vui lòng chọn
                đúng tài khoản Google quản trị viên.
              </div>
            )}

            {authError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{authError}</p>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={onGoogleSignIn}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.37-1.54 4.02-5.27 4.02-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 3.88 14.69 3 12.17 3 7.1 3 3 7.11 3 12.25s4.1 9.25 9.17 9.25c5.29 0 8.8-3.72 8.8-8.95 0-.6-.06-1.06-.14-1.45z"
                />
              </svg>
              <span>
                {authBusy
                  ? 'Đang mở đăng nhập Google...'
                  : signedInEmail
                  ? 'Chọn tài khoản Google khác'
                  : 'Đăng nhập bằng Google'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm cursor-pointer"
            >
              Tiếp tục chế độ chỉ xem
            </button>
          </div>
        ) : (
          <>
            {signedInEmail && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/70 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
                <span className="truncate">Đã xác thực: {signedInEmail}</span>
                {onSignOutGoogle && (
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    className="font-semibold underline shrink-0 cursor-pointer"
                  >
                    Đổi TK
                  </button>
                )}
              </div>
            )}

            <div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''));
                  setError('');
                }}
                placeholder="••••••"
                className="w-full min-h-[52px] text-center text-2xl tracking-[0.4em] font-bold rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
              {error && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 mt-2">
                  {error}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="min-h-[46px] rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white font-semibold text-sm cursor-pointer"
              >
                Mở khóa
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

/* ======================== CONFIRM DIALOG ======================== */
interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Xác nhận xóa',
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#131E24] rounded-3xl w-full max-w-sm p-6 space-y-4 border border-slate-200 dark:border-slate-800"
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {description}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
