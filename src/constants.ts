import { AppState, ExpenseCategory } from './types';

export const STORAGE_KEY = 'kehoach_dulich_chung_v1';
export const THEME_STORAGE_KEY = 'kehoach_dulich_theme_v1';
export const DEFAULT_TRIP_ID = 'main';
export const BOOTSTRAP_ADMIN_EMAIL = 'panpro202620262026@gmail.com';
export const FUND_PAYER_ID = '__fund__';
export const FUND_PAYER_LABEL = 'Trả từ tiền quỹ';

export interface CategoryMeta {
  key: ExpenseCategory;
  label: string;
  emoji: string;
  color: string;
  softBg: string;
  textColor: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    key: 'food',
    label: 'Ăn uống',
    emoji: '🍲',
    color: '#EA580C',
    softBg: 'bg-orange-100/80 dark:bg-orange-950/60',
    textColor: 'text-orange-700 dark:text-orange-300',
  },
  {
    key: 'fuel',
    label: 'Xăng xe',
    emoji: '⛽',
    color: '#0E7C86',
    softBg: 'bg-teal-100/80 dark:bg-teal-950/60',
    textColor: 'text-teal-700 dark:text-teal-300',
  },
  {
    key: 'lodging',
    label: 'Lưu trú',
    emoji: '🏡',
    color: '#2563EB',
    softBg: 'bg-blue-100/80 dark:bg-blue-950/60',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  {
    key: 'tickets',
    label: 'Vé tham quan',
    emoji: '🎟️',
    color: '#D97706',
    softBg: 'bg-amber-100/80 dark:bg-amber-950/60',
    textColor: 'text-amber-700 dark:text-amber-300',
  },
  {
    key: 'other',
    label: 'Khác',
    emoji: '🧺',
    color: '#64748B',
    softBg: 'bg-slate-200/80 dark:bg-slate-800',
    textColor: 'text-slate-700 dark:text-slate-300',
  },
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<ExpenseCategory, CategoryMeta>
);

export const FAMILY_COLORS = [
  { hex: '#0E7C86', name: 'Xanh ngọc' },
  { hex: '#EA580C', name: 'Cam ấm' },
  { hex: '#2563EB', name: 'Xanh biển' },
  { hex: '#059669', name: 'Xanh lá' },
  { hex: '#D97706', name: 'Vàng hổ phách' },
  { hex: '#DB2777', name: 'Hồng san hô' },
  { hex: '#4F46E5', name: 'Chàm' },
  { hex: '#DC2626', name: 'Đỏ son' },
];

export interface BankOption {
  code: string;
  bin: string;
  name: string;
}

export const VIETNAM_BANKS: BankOption[] = [
  { code: 'MB', bin: '970422', name: 'MB Bank (Quân Đội)' },
  { code: 'VCB', bin: '970436', name: 'Vietcombank' },
  { code: 'TCB', bin: '970407', name: 'Techcombank' },
  { code: 'BIDV', bin: '970418', name: 'BIDV' },
  { code: 'ICB', bin: '970415', name: 'VietinBank' },
  { code: 'ACB', bin: '970416', name: 'ACB' },
  { code: 'VPB', bin: '970432', name: 'VPBank' },
  { code: 'TPB', bin: '970423', name: 'TPBank' },
  { code: 'STB', bin: '970403', name: 'Sacombank' },
  { code: 'HDB', bin: '970437', name: 'HDBank' },
  { code: 'VIB', bin: '970441', name: 'VIB' },
  { code: 'VBA', bin: '970405', name: 'Agribank' },
  { code: 'OCB', bin: '970448', name: 'OCB' },
  { code: 'MSB', bin: '970426', name: 'MSB' },
  { code: 'SHB', bin: '970443', name: 'SHB' },
  { code: 'EIB', bin: '970431', name: 'Eximbank' },
];

export const DEFAULT_QR_IMAGE =
  '/assets/aistudio/1796643105828_1956985053124541150_g4582865272238419823_4303c94fa5bd5f0e11e3919174ba33d1_d56e56a0.jpg';

export const DEFAULT_ADMIN_PIN = '123456';

export const DEFAULT_QR_ACCOUNT: AppState['qrAccounts'][number] = {
  id: 'qr-1',
  label: 'Quỹ chung — Nguyễn Thị Mỹ Dung',
  accountName: 'NGUYEN THI MY DUNG',
  bankCode: 'VBA',
  bankName: 'Agribank - Chi nhánh H. Cam Lâm - Khánh Hòa',
  accountNumber: '4706205170854',
  transferNote: 'Ung tien du lich chung - [Ten GD]',
  customImage: DEFAULT_QR_IMAGE,
  mode: 'upload',
  isDefault: true,
  isActive: true,
};

export const DEFAULT_ITINERARY: AppState['itinerary'] = [
  {
    id: 'iti-1',
    title: 'Tập trung & xuất phát',
    startTime: '2026-12-12T05:30',
    endTime: '2026-12-12T06:00',
    location: 'Cam Lâm, Khánh Hòa',
    note: 'Kiểm tra hành lý, chuẩn bị tư trang cá nhân, mang thuốc say xe nếu cần',
    stopType: 'start',
  },
  {
    id: 'iti-2',
    title: 'Ăn sáng & nghỉ chân',
    startTime: '2026-12-12T06:00',
    endTime: '2026-12-12T06:30',
    location: 'Ăn sáng tự túc',
    note: 'Trẻ Em dễ ói trên xe, mọi người cân nhắc cho con ăn uống nhé',
    stopType: 'stop',
  },
  {
    id: 'iti-3',
    title: 'Dừng Giữa Đường nghỉ ngơi',
    startTime: '2026-12-12T08:00',
    endTime: '2026-12-12T08:45',
    location: 'Tìm Chỗ nào Chill mát mẻ dừng xe nghỉ ngơi',
    note: 'Anh em tranh thủ làm miếng nước, cafe, vệ sinh...',
    stopType: 'stop',
  },
  {
    id: 'iti-4',
    title: 'Ăn Trưa tại Đà Lạt',
    startTime: '2026-12-12T11:00',
    endTime: '2026-12-12T11:59',
    location: 'Sẽ tìm quán sau',
    note: 'Mọi người tranh thủ Ăn Trưa tại Đà Lạt và sau đó nhận phòng',
    stopType: 'stop',
  },
  {
    id: 'iti-5',
    title: 'Nhận Phòng, Check in',
    startTime: '2026-12-12T12:00',
    endTime: '2026-12-12T12:20',
    location: 'Sakura Home Đà Lạt',
    note: 'Mọi người tranh thủ tắm rửa nghỉ ngơi',
    stopType: 'stop',
  },
  {
    id: 'iti-6',
    title: 'Tập Trung ăn sáng',
    startTime: '2026-12-13T08:00',
    endTime: '2026-12-13T09:55',
    location: 'Địa điểm cập nhật sau',
    note: 'Mọi người tập trung ăn sáng sau đó đi tham quan vài địa điểm',
    stopType: 'stop',
  },
  {
    id: 'iti-7',
    title: 'Trả phòng & chuẩn bị kết thúc chuyến',
    startTime: '2026-12-13T11:45',
    endTime: '2026-12-13T12:00',
    location: 'Sakura Home Đà Lạt',
    note: 'Mọi người tranh thủ kiểm tra tư trang, hành lý chuẩn bị trả phòng',
    stopType: 'stop',
  },
  {
    id: 'iti-8',
    title: 'Ăn trưa chuẩn bị về lại Khánh Hòa',
    startTime: '2026-12-13T12:00',
    endTime: '2026-12-13T13:30',
    location: 'Sẽ cung cấp địa điểm sau',
    note: 'Mọi người tranh thủ dùng buổi trưa, sau đó chúng ta lên xe về lại Nha Trang',
    stopType: 'end',
  },
];

export const DEFAULT_FAMILIES: AppState['families'] = [
  {
    id: 'fam-duy-thu',
    name: 'Gia Đình Duy Thu',
    adults: 3,
    children: 3,
    color: '#0E7C86',
    avatarText: 'DT',
  },
  {
    id: 'fam-tung-trang',
    name: 'Gia Đình Tùng Trang',
    adults: 2,
    children: 2,
    color: '#EA580C',
    avatarText: 'TT',
  },
  {
    id: 'fam-nam-nhu',
    name: 'Gia Đình Nam Như',
    adults: 2,
    children: 0,
    color: '#2563EB',
    avatarText: 'NN',
  },
  {
    id: 'fam-bon',
    name: 'Gia Đình Bòn+',
    adults: 1,
    children: 2,
    color: '#059669',
    avatarText: 'B+',
  },
  {
    id: 'fam-pan-vy',
    name: 'Gia Đình Pan Vy',
    adults: 2,
    children: 0,
    color: '#D97706',
    avatarText: 'PV',
  },
  {
    id: 'fam-thanh-thao',
    name: 'Gia Đình Thanh Thảo',
    adults: 2,
    children: 2,
    color: '#DB2777',
    avatarText: 'TT',
  },
  {
    id: 'fam-nguyen-dung',
    name: 'Gia Đình Nguyên Dung',
    adults: 2,
    children: 2,
    color: '#4F46E5',
    avatarText: 'ND',
  },
];

export const DEFAULT_ADVANCES: AppState['advances'] = [
  {
    id: 'adv-duy-thu-1',
    familyId: 'fam-duy-thu',
    amount: 1000000,
    type: 'advance',
    dateTime: '2026-12-07T20:30',
    note: 'Ứng tiền vào quỹ chung',
  },
  {
    id: 'adv-nam-nhu-1',
    familyId: 'fam-nam-nhu',
    amount: 500000,
    type: 'advance',
    dateTime: '2026-12-07T20:30',
    note: 'Ứng tiền vào quỹ chung',
  },
];

export function createSampleState(): AppState {
  return {
    settings: {
      tripName: 'Du lịch Đà Lạt — Cuối tuần gắn kết',
      startDate: '2026-12-12',
      endDate: '2026-12-13',
      location: 'TP. Đà Lạt, Lâm Đồng',
      adultWeight: 1,
      childWeight: 0.25,
      adminPin: DEFAULT_ADMIN_PIN,
      hasCustomPin: true,
      theme: 'light',
    },
    families: DEFAULT_FAMILIES.map((f) => ({ ...f })),
    advances: DEFAULT_ADVANCES.map((a) => ({ ...a })),
    expenses: [],
    qrAccounts: [{ ...DEFAULT_QR_ACCOUNT }],
    itinerary: DEFAULT_ITINERARY.map((item) => ({ ...item })),
    logs: [
      {
        id: 'log-init-1',
        timestamp: '2026-12-07T20:30:00',
        action: 'add',
        entity: 'advance',
        summary: 'Thêm khoản ứng 500.000đ — Gia Đình Nam Như',
      },
      {
        id: 'log-init-2',
        timestamp: '2026-12-07T20:30:00',
        action: 'add',
        entity: 'advance',
        summary: 'Thêm khoản ứng 1.000.000đ — Gia Đình Duy Thu',
      },
      {
        id: 'log-init-3',
        timestamp: '2026-12-07T20:30:00',
        action: 'add',
        entity: 'family',
        summary: 'Đã thêm 7 gia đình tham gia chuyến đi (1.500.000đ tiền ứng)',
      },
    ],
  };
}
