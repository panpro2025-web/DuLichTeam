import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Settings,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { VIETNAM_BANKS } from '../constants';
import { QrAccount, TripSettings } from '../types';
import { compressImageFile, createId, formatVND } from '../utils/calculations';
import { QrCodeDisplay } from './QrCodeDisplay';

interface QrViewProps {
  qrAccounts: QrAccount[];
  settings: TripSettings;
  isAdmin: boolean;
  onSaveQrAccount: (account: QrAccount, isEdit: boolean) => void;
  onDeleteQrAccount: (account: QrAccount) => void;
  onSetDefaultQr: (id: string) => void;
  onToggleActiveQr: (id: string) => void;
  onNotify: (message: string) => void;
  onUpdatePin: (newPin: string) => void;
}

export function QrView({
  qrAccounts,
  settings,
  isAdmin,
  onSaveQrAccount,
  onDeleteQrAccount,
  onSetDefaultQr,
  onToggleActiveQr,
  onNotify,
  onUpdatePin,
}: QrViewProps) {
  const visibleAccounts = qrAccounts
    .filter((q) => q.isActive)
    .sort((a, b) => (a.isDefault === b.isDefault ? 0 : a.isDefault ? -1 : 1));

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [customAmount, setCustomAmount] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Admin + PIN gate
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);

  // Setup PIN on first unlock option
  const [newPinSetup, setNewPinSetup] = useState('');

  // Admin form modal state
  const [editingQr, setEditingQr] = useState<QrAccount | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Touch swipe support for mobile
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (selectedIndex >= visibleAccounts.length) {
      setSelectedIndex(0);
    }
  }, [visibleAccounts.length, selectedIndex]);

  useEffect(() => {
    if (!isAdmin) {
      setIsAdminUnlocked(false);
      setIsFormOpen(false);
      setShowPinModal(false);
    }
  }, [isAdmin]);

  const currentAccount = visibleAccounts[selectedIndex] || null;

  const copyText = async (text: string, fieldKey: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      onNotify(`Đã sao chép ${label}`);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      onNotify('Không thể tự động sao chép, vui lòng chọn tay.');
    }
  };

  const handleOpenAdmin = () => {
    if (!isAdmin) return;
    setIsAdminUnlocked(true);
  };

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === settings.adminPin) {
      setIsAdminUnlocked(true);
      setShowPinModal(false);
      setPinError('');
    } else {
      setPinError('Mã PIN chưa đúng. Vui lòng thử lại.');
    }
  };

  const parsedOverrideAmount = Number(customAmount.replace(/\D/g, '')) || 0;

  if (isAdmin && isAdminUnlocked) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setIsAdminUnlocked(false);
                setIsFormOpen(false);
              }}
              aria-label="Quay lại màn hình QR"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-[#131E24] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Quản trị mã QR ứng tiền
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Thêm, sửa, ẩn/hiện hoặc đặt tài khoản mặc định
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingQr(null);
              setIsFormOpen(true);
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mã QR mới</span>
          </button>
        </div>

        {/* Gợi ý đổi PIN nếu đang dùng PIN mặc định */}
        {!settings.hasCustomPin && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-amber-900 dark:text-amber-200">
              Bạn đang dùng mã PIN mặc định <strong>123456</strong>. Đặt mã PIN riêng (4–6 số) để
              bảo vệ danh sách tài khoản.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPinSetup}
                onChange={(e) => setNewPinSetup(e.target.value.replace(/\D/g, ''))}
                placeholder="PIN mới (4-6 số)"
                className="w-36 min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (newPinSetup.length < 4 || newPinSetup.length > 6) {
                    onNotify('Mã PIN phải gồm 4 đến 6 chữ số.');
                    return;
                  }
                  onUpdatePin(newPinSetup);
                  setNewPinSetup('');
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                Lưu PIN
              </button>
            </div>
          </div>
        )}

        {isFormOpen && (
          <QrAccountForm
            initial={editingQr}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingQr(null);
            }}
            onSave={(acc) => {
              onSaveQrAccount(acc, Boolean(editingQr));
              setIsFormOpen(false);
              setEditingQr(null);
            }}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {qrAccounts.map((acc) => (
            <div
              key={acc.id}
              className={`bg-white dark:bg-[#131E24] rounded-2xl p-5 border transition-opacity ${
                acc.isActive
                  ? 'border-slate-200/80 dark:border-slate-800'
                  : 'border-dashed border-slate-300 dark:border-slate-700 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                    {acc.label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {acc.isDefault ? 'Mặc định · ' : ''}
                    {acc.isActive ? 'Đang hiển thị' : 'Đang ẩn'} ·{' '}
                    {acc.mode === 'upload' ? 'Ảnh tải lên' : 'VietQR tự động'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetDefaultQr(acc.id)}
                    title="Đặt làm mặc định"
                    aria-label={`Đặt ${acc.label} làm mặc định`}
                    className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                      acc.isDefault
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                        : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${acc.isDefault ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleActiveQr(acc.id)}
                    title={acc.isActive ? 'Ẩn mã QR' : 'Hiện mã QR'}
                    aria-label={acc.isActive ? `Ẩn ${acc.label}` : `Hiện ${acc.label}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {acc.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <QrCodeDisplay account={acc} sizeClass="w-24 h-24" />
                <div className="text-sm space-y-1 min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                    {acc.accountName}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 truncate">{acc.bankName}</p>
                  <p className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {acc.accountNumber}
                  </p>
                  {acc.defaultAmount ? (
                    <p className="text-xs text-[#0E7C86] dark:text-[#22B8C7] tabular-nums">
                      Gợi ý: {formatVND(acc.defaultAmount)}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingQr(acc);
                    setIsFormOpen(true);
                  }}
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Sửa</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteQrAccount(acc)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Quét QR ứng tiền
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Mở ứng dụng ngân hàng để quét mã chuyển khoản vào quỹ chung
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={handleOpenAdmin}
            aria-label="Quản trị mã QR"
            title="Quản trị mã QR"
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#131E24] border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-5 h-5" />
            <span className="hidden sm:inline">Quản trị</span>
          </button>
        )}
      </div>

      {/* Chọn tài khoản nếu có nhiều mã QR */}
      {visibleAccounts.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {visibleAccounts.map((acc, idx) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                idx === selectedIndex
                  ? 'bg-[#0E7C86] text-white'
                  : 'bg-white dark:bg-[#131E24] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {acc.label}
            </button>
          ))}
        </div>
      )}

      {!currentAccount ? (
        <div className="bg-white dark:bg-[#131E24] rounded-3xl p-10 border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <p className="text-4xl" aria-hidden="true">
            🏦
          </p>
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            Chưa có mã QR nào đang hiển thị
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Bấm nút bánh răng để vào trang Quản trị và thêm tài khoản nhận tiền ứng.'
              : 'Quản trị viên chưa bật mã QR hiển thị.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAdmin}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0E7C86] text-white text-sm font-semibold hover:bg-[#0C636C] cursor-pointer"
            >
              Mở quản trị mã QR
            </button>
          )}
        </div>
      ) : (
        <div
          className="bg-white dark:bg-[#131E24] rounded-3xl p-5 sm:p-8 border border-slate-200/80 dark:border-slate-800 space-y-6"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || visibleAccounts.length <= 1) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (dx > 50) {
              setSelectedIndex((prev) =>
                prev === 0 ? visibleAccounts.length - 1 : prev - 1
              );
            } else if (dx < -50) {
              setSelectedIndex((prev) => (prev + 1) % visibleAccounts.length);
            }
            touchStartX.current = null;
          }}
        >
          <div className="flex items-center justify-between gap-2">
            {visibleAccounts.length > 1 ? (
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex((prev) =>
                    prev === 0 ? visibleAccounts.length - 1 : prev - 1
                  )
                }
                aria-label="Mã QR trước"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-11" />
            )}

            <div className="text-center min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                {currentAccount.label}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {currentAccount.bankName}
                {visibleAccounts.length > 1
                  ? ` · ${selectedIndex + 1}/${visibleAccounts.length}`
                  : ''}
              </p>
            </div>

            {visibleAccounts.length > 1 ? (
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex((prev) => (prev + 1) % visibleAccounts.length)
                }
                aria-label="Mã QR tiếp theo"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-11" />
            )}
          </div>

          <div className="flex justify-center">
            <QrCodeDisplay
              account={currentAccount}
              overrideAmount={parsedOverrideAmount || undefined}
              overrideNote={customNote || undefined}
              sizeClass="w-64 h-64 sm:w-72 sm:h-72"
            />
          </div>

          {/* Tùy chỉnh nhanh số tiền / nội dung khi quét VietQR */}
          {currentAccount.mode === 'vietqr' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Số tiền muốn ứng (tùy chọn)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={customAmount}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setCustomAmount(
                      digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''
                    );
                  }}
                  placeholder={
                    currentAccount.defaultAmount
                      ? formatVND(currentAccount.defaultAmount)
                      : 'Nhập số tiền VNĐ'
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Nội dung chuyển khoản riêng
                </label>
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder={currentAccount.transferNote || 'VD: GD Anh Tuan ung tien'}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
                />
              </div>
            </div>
          )}

          {/* Thông tin tài khoản + nút sao chép lớn */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            <div className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Chủ tài khoản</p>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {currentAccount.accountName}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">Số tài khoản</p>
                <p className="text-lg font-bold tracking-wider text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {currentAccount.accountNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(currentAccount.accountNumber, 'acc', 'số tài khoản')
                }
                className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#0E7C86] dark:text-[#34D1DF] text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedField === 'acc' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ghi chú nội dung chuyển khoản
                </p>
                <p className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-200 mt-0.5 break-words">
                  {customNote.trim() || currentAccount.transferNote || 'Ung tien du lich chung'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    customNote.trim() ||
                      currentAccount.transferNote ||
                      'Ung tien du lich chung',
                    'note',
                    'nội dung chuyển khoản'
                  )
                }
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedField === 'note' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập PIN quản trị */}
      {showPinModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowPinModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Nhập mã PIN quản trị"
        >
          <form
            onSubmit={handleVerifyPin}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#131E24] rounded-t-3xl sm:rounded-3xl w-full sm:max-w-sm p-6 space-y-4 border border-slate-200 dark:border-slate-800"
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0E7C86] dark:text-[#22B8C7] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Xác thực mã PIN
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nhập mã PIN 4–6 số để quản trị mã QR
                </p>
              </div>
            </div>

            <div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, ''));
                  setPinError('');
                }}
                placeholder="••••••"
                className="w-full min-h-[52px] text-center text-2xl tracking-[0.4em] font-bold rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
              {pinError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 mt-2">
                  {pinError}
                </p>
              )}
              {!settings.hasCustomPin && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Gợi ý: mã PIN mặc định là <strong>123456</strong> (có thể đổi trong Cài đặt).
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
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
          </form>
        </div>
      )}
    </div>
  );
}

interface QrAccountFormProps {
  initial: QrAccount | null;
  onCancel: () => void;
  onSave: (account: QrAccount) => void;
}

function QrAccountForm({ initial, onCancel, onSave }: QrAccountFormProps) {
  const [mode, setMode] = useState<'vietqr' | 'upload'>(initial?.mode || 'vietqr');
  const [label, setLabel] = useState(initial?.label || '');
  const [accountName, setAccountName] = useState(initial?.accountName || '');
  const [bankCode, setBankCode] = useState(initial?.bankCode || 'MB');
  const [accountNumber, setAccountNumber] = useState(initial?.accountNumber || '');
  const [defaultAmount, setDefaultAmount] = useState(
    initial?.defaultAmount ? String(initial.defaultAmount) : ''
  );
  const [transferNote, setTransferNote] = useState(
    initial?.transferNote || 'Ung tien du lich chung'
  );
  const [customImage, setCustomImage] = useState(initial?.customImage || '');
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 800, 0.85);
      setCustomImage(dataUrl);
      setError('');
    } catch {
      setError('Không thể đọc tệp ảnh QR. Vui lòng chọn ảnh JPG/PNG.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('Vui lòng nhập tên gợi nhớ cho mã QR (vd: Quỹ chung — Chị Lan).');
      return;
    }
    if (!accountName.trim()) {
      setError('Vui lòng nhập tên chủ tài khoản.');
      return;
    }
    if (!accountNumber.trim()) {
      setError('Vui lòng nhập số tài khoản.');
      return;
    }
    if (mode === 'upload' && !customImage) {
      setError('Vui lòng tải ảnh mã QR lên hoặc chuyển sang tạo VietQR tự động.');
      return;
    }

    const bank = VIETNAM_BANKS.find((b) => b.code === bankCode);
    const parsedAmount = Number(defaultAmount.replace(/\D/g, '')) || 0;

    onSave({
      id: initial?.id || createId('qr'),
      label: label.trim(),
      accountName: accountName.trim().toUpperCase(),
      bankCode,
      bankName: bank ? bank.name : bankCode,
      accountNumber: accountNumber.trim(),
      defaultAmount: parsedAmount > 0 ? parsedAmount : undefined,
      transferNote: transferNote.trim(),
      customImage: mode === 'upload' ? customImage : undefined,
      mode,
      isDefault: initial?.isDefault ?? false,
      isActive: initial?.isActive ?? true,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-[#131E24] rounded-2xl p-5 border border-[#0E7C86]/40 space-y-4"
    >
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
        {initial ? 'Chỉnh sửa mã QR' : 'Thêm mã QR mới'}
      </h2>

      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl max-w-md">
        <button
          type="button"
          onClick={() => setMode('vietqr')}
          className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'vietqr'
              ? 'bg-white dark:bg-[#131E24] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Tạo VietQR tự động
        </button>
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'upload'
              ? 'bg-white dark:bg-[#131E24] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Tải ảnh QR lên
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Tên hiển thị / người giữ quỹ *
          </label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="VD: Quỹ chung — Chị Lan"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Ngân hàng *
          </label>
          <select
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          >
            {VIETNAM_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Số tài khoản *
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="VD: 0912345678"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Tên chủ tài khoản *
          </label>
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="VD: TRAN THI LAN"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Số tiền gợi ý (VNĐ, tùy chọn)
          </label>
          <input
            type="number"
            min="0"
            step="50000"
            value={defaultAmount}
            onChange={(e) => setDefaultAmount(e.target.value)}
            placeholder="VD: 1000000"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Nội dung chuyển khoản mặc định
          </label>
          <input
            type="text"
            value={transferNote}
            onChange={(e) => setTransferNote(e.target.value)}
            placeholder="VD: Ung tien du lich Da Lat"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
          />
        </div>
      </div>

      {mode === 'upload' && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Ảnh mã QR *
          </label>
          <label className="min-h-[48px] px-4 py-3 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-sm font-semibold text-[#0E7C86] dark:text-[#22B8C7] hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{customImage ? 'Chọn ảnh khác' : 'Tải ảnh mã QR từ máy'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          {customImage && (
            <img
              src={customImage}
              alt="Xem trước mã QR"
              className="w-36 h-36 object-contain rounded-xl border border-slate-200 bg-white p-1.5"
            />
          )}
        </div>
      )}

      {error && (
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
      )}

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer"
        >
          Hủy
        </button>
        <button
          type="submit"
          className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold cursor-pointer"
        >
          {initial ? 'Cập nhật mã QR' : 'Lưu mã QR'}
        </button>
      </div>
    </form>
  );
}
