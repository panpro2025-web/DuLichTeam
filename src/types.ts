export type ExpenseCategory =
  | 'food'
  | 'fuel'
  | 'lodging'
  | 'tickets'
  | 'other';

export interface Family {
  id: string;
  name: string;
  adults: number;
  children: number;
  /** Có đặt phòng lưu trú (được chia tiền chi mục Lưu trú) */
  hasRoom?: boolean;
  /** Số lượng phòng của gia đình (mặc định 1 khi có phòng) */
  rooms?: number;
  color: string;
  avatarText: string;
}

export interface Advance {
  id: string;
  familyId: string;
  amount: number;
  /** 'advance' = ứng vào quỹ (+), 'withdraw' = trích tiền từ quỹ ra (-) */
  type?: 'advance' | 'withdraw';
  dateTime: string; // ISO local datetime string YYYY-MM-DDTHH:mm
  note: string;
}

export interface Expense {
  id: string;
  title: string;
  quantity: number;
  unitPrice: number;
  category: ExpenseCategory;
  familyId: string;
  dateTime: string; // ISO local datetime string YYYY-MM-DDTHH:mm
  note: string;
  receiptImage?: string; // base64 compressed JPEG/PNG
}

export interface QrAccount {
  id: string;
  label: string;
  accountName: string;
  bankCode: string; // VietQR short code e.g. MB, VCB, TCB
  bankName: string;
  accountNumber: string;
  defaultAmount?: number;
  transferNote: string;
  customImage?: string; // Uploaded QR image data URL
  mode: 'vietqr' | 'upload';
  isDefault: boolean;
  isActive: boolean;
}

export interface TripSettings {
  tripName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  location: string;
  adultWeight: number; // default 1
  childWeight: number; // default 0.25
  adminPin: string; // 4-6 digits, default '1234'
  hasCustomPin: boolean;
  theme: 'light' | 'dark';
}

export type ItineraryStopType = 'start' | 'stop' | 'end';

export interface ItineraryItem {
  id: string;
  title: string;
  startTime: string; // YYYY-MM-DDTHH:mm
  endTime?: string; // YYYY-MM-DDTHH:mm
  location: string;
  mapLink?: string; // Google Maps URL or "lat,lng"
  note?: string;
  stopType: ItineraryStopType;
}

export interface AuditLog {
  id: string;
  timestamp: string; // ISO string
  action: 'add' | 'edit' | 'delete' | 'settings' | 'reset';
  entity: 'family' | 'advance' | 'expense' | 'qr' | 'itinerary' | 'settings' | 'system';
  summary: string;
}

export interface SettlementStatus {
  settled: boolean;
  settledAt?: string; // ISO string
  /** Số tiền netBalance tại thời điểm xác nhận (dương = thu, âm = hoàn trả) */
  amount?: number;
}

export interface AppState {
  families: Family[];
  advances: Advance[];
  expenses: Expense[];
  qrAccounts: QrAccount[];
  itinerary: ItineraryItem[];
  settings: TripSettings;
  logs: AuditLog[];
  settlements?: Record<string, SettlementStatus>;
}

export interface FamilyCalculation {
  family: Family;
  headcount: number;
  /** Số phòng tính chia lưu trú (0 nếu không check có phòng) */
  rooms: number;
  totalAdvanced: number;
  totalPurchased: number;
  /** Phần chi tiêu chung (không gồm lưu trú) chia theo đầu người */
  generalShare: number;
  /** Phần chi tiêu lưu trú chia theo số phòng */
  lodgingShare: number;
  fairShare: number;
  /** Positive = cần đóng thêm, Negative = được hoàn lại */
  netBalance: number;
  expenses: Expense[];
  advances: Advance[];
}

export interface SettlementTransfer {
  from: string;
  fromColor: string;
  to: string;
  toColor: string;
  amount: number;
  isFromFund?: boolean;
  isToFund?: boolean;
}

export interface TripSummary {
  totalAdvances: number;
  totalExpenses: number;
  generalExpenses: number;
  lodgingExpenses: number;
  remainingFund: number; // totalAdvances - totalExpenses
  isOverBudget: boolean;
  totalAdults: number;
  totalChildren: number;
  totalHeadcount: number;
  totalRooms: number;
  costPerHead: number;
  costPerRoom: number;
  familyStats: FamilyCalculation[];
  categoryTotals: Record<ExpenseCategory, number>;
  transfers: SettlementTransfer[];
}

export type TabKey = 'home' | 'expenses' | 'qr' | 'settings';
