import { useEffect, useState } from 'react';
import {
  CloudUpload,
  Download,
  FileSpreadsheet,
  ImageDown,
  Lock,
  LogOut,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { AppState, TripSettings, TripSummary } from '../types';
import {
  exportSummaryImage,
  exportToCSV,
  formatDateOnly,
  formatHeadcount,
} from '../utils/calculations';

interface SettingsViewProps {
  state: AppState;
  summary: TripSummary;
  isAdmin: boolean;
  adminEmail?: string | null;
  isSyncingCloud?: boolean;
  onSyncToCloud?: () => void;
  onApplyDefaultItinerary?: () => void;
  onRequestAdmin: () => void;
  onLogoutAdmin: () => void;
  onUpdateSettings: (partial: Partial<TripSettings>, logSummary: string) => void;
  onResetSample: () => void;
  onClearAllData: () => void;
  onNotify: (message: string) => void;
}

export function SettingsView({
  state,
  summary,
  isAdmin,
  adminEmail,
  isSyncingCloud = false,
  onSyncToCloud,
  onApplyDefaultItinerary,
  onRequestAdmin,
  onLogoutAdmin,
  onUpdateSettings,
  onResetSample,
  onClearAllData,
  onNotify,
}: SettingsViewProps) {
  const { settings } = state;

  const [tripName, setTripName] = useState(settings.tripName);
  const [location, setLocation] = useState(settings.location);
  const [startDate, setStartDate] = useState(settings.startDate);
  const [endDate, setEndDate] = useState(settings.endDate);

  const [adultWeight, setAdultWeight] = useState(String(settings.adultWeight));
  const [childWeight, setChildWeight] = useState(String(settings.childWeight));
  const [weightError, setWeightError] = useState('');

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    setTripName(settings.tripName);
    setLocation(settings.location);
    setStartDate(settings.startDate);
    setEndDate(settings.endDate);
    setAdultWeight(String(settings.adultWeight));
    setChildWeight(String(settings.childWeight));
  }, [settings]);

  const handleSaveTripInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripName.trim()) {
      onNotify('Tên chuyến đi không được để trống.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      onNotify('Ngày về không thể trước ngày đi.');
      return;
    }
    onUpdateSettings(
      {
        tripName: tripName.trim(),
        location: location.trim(),
        startDate,
        endDate,
      },
      `Cập nhật thông tin chuyến đi "${tripName.trim()}"`
    );
    onNotify('Đã lưu thông tin chuyến đi.');
  };

  const handleSaveWeights = (e: React.FormEvent) => {
    e.preventDefault();
    const aw = Number(adultWeight);
    const cw = Number(childWeight);
    if (!Number.isFinite(aw) || aw <= 0) {
      setWeightError('Hệ số người lớn phải lớn hơn 0.');
      return;
    }
    if (!Number.isFinite(cw) || cw < 0) {
      setWeightError('Hệ số trẻ nhỏ không được âm.');
      return;
    }
    setWeightError('');
    onUpdateSettings(
      { adultWeight: aw, childWeight: cw },
      `Đổi hệ số đầu người: Lớn = ${aw}, Trẻ nhỏ = ${cw}`
    );
    onNotify('Đã cập nhật hệ số đầu người và tính lại chi phí.');
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPin.trim() !== settings.adminPin) {
      setPinError('Mã PIN hiện tại chưa đúng.');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinError('Mã PIN mới phải gồm 4 đến 6 chữ số.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Xác nhận mã PIN mới không khớp.');
      return;
    }
    setPinError('');
    onUpdateSettings(
      { adminPin: newPin, hasCustomPin: true },
      'Đã thay đổi mã PIN quản trị QR'
    );
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    onNotify('Đổi mã PIN quản trị thành công.');
  };

  const previewAw = Number(adultWeight) || 0;
  const previewCw = Number(childWeight) || 0;
  const exampleTotal = 2 * previewAw + 2 * previewCw;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Cài đặt chuyến đi
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {isAdmin
            ? 'Đang mở quyền quản trị — mọi thay đổi được lưu tự động'
            : 'Chế độ xem dành cho gia đình (chỉ Admin mới được thêm, sửa, xóa)'}
        </p>
      </div>

      {/* 0. Quyền quản trị (Admin) */}
      <div className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isAdmin
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isAdmin ? 'Chế độ Quản trị (Admin)' : 'Chế độ Xem (Gia đình)'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? 'Bạn có thể thêm, sửa, xóa gia đình, chi tiêu, lộ trình và mã QR.'
                : 'Đăng nhập bằng mã PIN Admin để chỉnh sửa dữ liệu chuyến đi.'}
            </p>
          </div>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={onLogoutAdmin}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Khóa Admin</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestAdmin}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="w-4 h-4" />
            <span>Đăng nhập Admin</span>
          </button>
        )}
      </div>

      {/* 1. Thông tin chuyến đi */}
      {isAdmin ? (
        <form
          onSubmit={handleSaveTripInfo}
          className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Thông tin chuyến đi
          </h2>

          <div className="space-y-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tên chuyến đi *
              </label>
              <input
                type="text"
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder="VD: Du lịch Đà Lạt — Cuối tuần gắn kết"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Địa điểm
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="VD: TP. Đà Lạt, Lâm Đồng"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ngày đi
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ngày về
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
                />
              </div>
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Lưu thông tin</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Thông tin chuyến đi
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">Tên chuyến</span>
              <span className="font-semibold text-slate-900 dark:text-white text-right">
                {settings.tripName}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">Địa điểm</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                {settings.location || 'Chưa cập nhật'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">Thời gian</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums text-right">
                {settings.startDate || settings.endDate
                  ? `${formatDateOnly(settings.startDate)} – ${formatDateOnly(settings.endDate)}`
                  : 'Chưa cập nhật'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">Hệ số đầu người</span>
              <span className="font-semibold text-[#0E7C86] dark:text-[#22B8C7] tabular-nums text-right">
                1 lớn = {settings.adultWeight} · 1 nhỏ = {settings.childWeight}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Hệ số tính đầu người (chỉ Admin chỉnh) */}
      {isAdmin && (
        <form
          onSubmit={handleSaveWeights}
          className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 space-y-4"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Hệ số tính đầu người
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Mặc định: 1 người lớn = 1 · 2 trẻ nhỏ = 0.5 (mỗi bé = 0.25 đầu người)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Hệ số 1 người lớn
              </label>
              <input
                type="number"
                step="0.05"
                min="0.1"
                value={adultWeight}
                onChange={(e) => setAdultWeight(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Hệ số 1 trẻ nhỏ
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                value={childWeight}
                onChange={(e) => setChildWeight(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/70 rounded-xl px-4 py-3 tabular-nums">
            Ví dụ: Gia đình <strong>2 lớn + 2 nhỏ</strong> = 2 × {previewAw} + 2 × {previewCw} ={' '}
            <strong className="text-[#0E7C86] dark:text-[#22B8C7]">
              {formatHeadcount(exampleTotal)} đầu người
            </strong>
          </p>

          {weightError && (
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{weightError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setAdultWeight('1');
                setChildWeight('0.25');
              }}
              className="min-h-[42px] px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Về mặc định (1 / 0.25)
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Áp dụng hệ số</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. Giao diện sáng / tối */}
      <div className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Chế độ hiển thị
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Chọn giao diện sáng ban ngày hoặc tối dịu mắt buổi tối
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ theme: 'light' }, 'Chuyển sang giao diện Sáng')
            }
            className={`min-h-[42px] px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              settings.theme === 'light'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>Sáng</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ theme: 'dark' }, 'Chuyển sang giao diện Tối')
            }
            className={`min-h-[42px] px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              settings.theme === 'dark'
                ? 'bg-[#131E24] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>Tối</span>
          </button>
        </div>
      </div>

      {/* 4. Đổi mã PIN quản trị (chỉ Admin) */}
      {isAdmin && (
        <form
          onSubmit={handleChangePin}
          className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 space-y-4"
        >
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#0E7C86] dark:text-[#22B8C7] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Đổi mã PIN quản trị (Admin)
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Mã PIN gồm 4–6 chữ số dùng để mở quyền thêm, sửa, xóa dữ liệu và mã QR.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                PIN hiện tại
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                PIN mới (4–6 số)
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Nhập lại PIN mới
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7C86]"
              />
            </div>
          </div>

          {pinError && (
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{pinError}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
            >
              Cập nhật mã PIN
            </button>
          </div>
        </form>
      )}

      {/* 5. Xuất dữ liệu & Quản lý dữ liệu */}
      <div className="bg-white dark:bg-[#131E24] rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex items-start gap-3">
          <Download className="w-5 h-5 text-[#0E7C86] dark:text-[#22B8C7] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Xuất dữ liệu & sao lưu
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Tải bảng Excel (CSV có dấu tiếng Việt) hoặc ảnh tổng kết PNG để gửi vào nhóm chat
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              exportToCSV(state, summary);
              onNotify('Đã tải xuống file Excel / CSV.');
            }}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#0E7C86] dark:text-[#34D1DF] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-5 h-5" />
            <span>Xuất file Excel / CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportSummaryImage(state, summary);
              onNotify('Đã tải xuống ảnh tổng kết PNG.');
            }}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-orange-50 dark:bg-orange-950/60 hover:bg-orange-100 dark:hover:bg-orange-900/60 text-orange-700 dark:text-orange-300 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <ImageDown className="w-5 h-5" />
            <span>Xuất ảnh tổng kết (PNG)</span>
          </button>
        </div>

        {isAdmin && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            {(onSyncToCloud || onApplyDefaultItinerary) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {onSyncToCloud && (
                  <button
                    type="button"
                    disabled={isSyncingCloud}
                    onClick={onSyncToCloud}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CloudUpload className="w-4 h-4 shrink-0" />
                    <span>
                      {isSyncingCloud ? 'Đang đồng bộ...' : 'Đồng bộ toàn bộ lên Cloud'}
                    </span>
                  </button>
                )}
                {onApplyDefaultItinerary && (
                  <button
                    type="button"
                    disabled={isSyncingCloud}
                    onClick={onApplyDefaultItinerary}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-60 text-[#0E7C86] dark:text-[#34D1DF] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>Nạp lộ trình 12/12 – 13/12</span>
                  </button>
                )}
              </div>
            )}
            {adminEmail && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đang đồng bộ tự động qua tài khoản quản trị: <strong>{adminEmail}</strong>
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onResetSample}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Khôi phục dữ liệu mẫu</span>
              </button>

              <button
                type="button"
                onClick={onClearAllData}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa toàn bộ dữ liệu</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
