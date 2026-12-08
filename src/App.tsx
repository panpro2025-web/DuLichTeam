/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  Home,
  Lock,
  Moon,
  Plus,
  QrCode,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  createSampleState,
  DEFAULT_ADMIN_PIN,
  DEFAULT_ADVANCES,
  DEFAULT_FAMILIES,
  DEFAULT_ITINERARY,
  DEFAULT_QR_ACCOUNT,
  FUND_PAYER_ID,
  FUND_PAYER_LABEL,
  STORAGE_KEY,
} from './constants';
import {
  Advance,
  AppState,
  AuditLog,
  Expense,
  ExpenseCategory,
  Family,
  ItineraryItem,
  QrAccount,
  SettlementStatus,
  TabKey,
  TripSettings,
} from './types';
import {
  buildShareText,
  calculateSummary,
  compareItineraryItems,
  createId,
  formatVND,
} from './utils/calculations';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
} from './firebase';
import {
  deleteAdvanceCloud,
  deleteExpenseCloud,
  deleteFamilyCascadeCloud,
  deleteItineraryCloud,
  replaceFullTripCloud,
  replaceItineraryOnlyCloud,
  saveAdvanceCloud,
  saveExpenseCloud,
  saveFamilyCloud,
  saveItineraryCloud,
  savePrivatePinCloud,
  saveQrAccountsCloud,
  saveSettlementCloud,
  saveTripSettingsCloud,
  subscribeToPrivateConfig,
  subscribeToSharedTrip,
} from './services/tripSync';
import { HomeView } from './components/HomeView';
import { ExpensesView } from './components/ExpensesView';
import { QrView } from './components/QrView';
import { SettingsView } from './components/SettingsView';
import {
  AdminPinModal,
  AdvanceModal,
  ConfirmDialog,
  ExpenseModal,
  FamilyModal,
  ItineraryModal,
  QuickAddModal,
} from './components/Modals';

interface ToastState {
  id: number;
  message: string;
  undoSnapshot?: AppState;
}

const MIGRATION_KEY = 'kehoach_dulich_migrated_agribank_v2';
const FAMILIES_MIGRATION_KEY = 'kehoach_dulich_migrated_families_v3';
const ITINERARY_1212_MIGRATION_KEY = 'kehoach_dulich_migrated_iti_1212_v4';
const THEME_STORAGE_KEY = 'kehoach_dulich_theme';
const ADMIN_SESSION_KEY = 'kehoach_dulich_admin_session';

function readSavedTheme(): 'light' | 'dark' | null {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
}

function loadInitialState(): AppState {
  const savedTheme = readSavedTheme();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(MIGRATION_KEY, '1');
      localStorage.setItem(FAMILIES_MIGRATION_KEY, '1');
      localStorage.setItem(ITINERARY_1212_MIGRATION_KEY, '1');
      const fresh = createSampleState();
      if (savedTheme) fresh.settings.theme = savedTheme;
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createSampleState();
    const needsMigration = !localStorage.getItem(MIGRATION_KEY);
    const needsFamiliesMigration = !localStorage.getItem(FAMILIES_MIGRATION_KEY);
    const needsItinerary1212Migration = !localStorage.getItem(ITINERARY_1212_MIGRATION_KEY);

    let families = Array.isArray(parsed.families) ? parsed.families : fallback.families;
    let advances = Array.isArray(parsed.advances) ? parsed.advances : fallback.advances;
    let expenses = Array.isArray(parsed.expenses) ? parsed.expenses : fallback.expenses;
    let qrAccounts = Array.isArray(parsed.qrAccounts)
      ? parsed.qrAccounts
      : fallback.qrAccounts;
    let settings: TripSettings = { ...fallback.settings, ...(parsed.settings || {}) };
    if (savedTheme) {
      settings = { ...settings, theme: savedTheme };
    }
    let logs = Array.isArray(parsed.logs) ? parsed.logs : fallback.logs;
    const settlements =
      parsed.settlements && typeof parsed.settlements === 'object'
        ? parsed.settlements
        : {};

    if (needsMigration) {
      const hasOldSampleQr = qrAccounts.some(
        (q) => q.id === 'qr-1' && q.accountNumber === '0912345678'
      );
      if (hasOldSampleQr) {
        qrAccounts = qrAccounts.map((q) =>
          q.id === 'qr-1' && q.accountNumber === '0912345678'
            ? { ...DEFAULT_QR_ACCOUNT }
            : q
        );
      } else if (qrAccounts.length === 0) {
        qrAccounts = [{ ...DEFAULT_QR_ACCOUNT }];
      }
      settings = {
        ...settings,
        adminPin: DEFAULT_ADMIN_PIN,
        hasCustomPin: true,
      };
      localStorage.setItem(MIGRATION_KEY, '1');
    }

    if (needsFamiliesMigration) {
      // Loại bỏ dữ liệu mẫu cũ (nếu còn), giữ nguyên gia đình/khoản chi người dùng tự tạo
      const oldSampleFamIds = new Set(['fam-nam', 'fam-lan', 'fam-tuan']);
      const oldSampleAdvIds = new Set(['adv-1', 'adv-2', 'adv-3']);
      const oldSampleExpIds = new Set(['exp-1', 'exp-2', 'exp-3', 'exp-4', 'exp-5', 'exp-6']);

      families = families.filter((f) => !oldSampleFamIds.has(f.id));
      advances = advances.filter(
        (a) => !oldSampleAdvIds.has(a.id) && !oldSampleFamIds.has(a.familyId)
      );
      expenses = expenses.filter(
        (e) => !oldSampleExpIds.has(e.id) && !oldSampleFamIds.has(e.familyId)
      );

      const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
      const existingNames = new Set(families.map((f) => normalize(f.name)));
      const existingIds = new Set(families.map((f) => f.id));

      DEFAULT_FAMILIES.forEach((df) => {
        if (!existingIds.has(df.id) && !existingNames.has(normalize(df.name))) {
          families.push({ ...df });
        }
      });

      const existingAdvIds = new Set(advances.map((a) => a.id));
      DEFAULT_ADVANCES.forEach((da) => {
        if (!existingAdvIds.has(da.id)) {
          advances = [{ ...da }, ...advances];
        }
      });

      const migrationLog: AuditLog = {
        id: createId('log'),
        timestamp: new Date().toISOString(),
        action: 'add',
        entity: 'family',
        summary:
          'Đã thêm 7 gia đình mới (Duy Thu ứng 1.000.000đ, Nam Như ứng 500.000đ)',
      };
      logs = [migrationLog, ...logs].slice(0, 120);

      localStorage.setItem(FAMILIES_MIGRATION_KEY, '1');
    }

    let itinerary = Array.isArray(parsed.itinerary)
      ? parsed.itinerary
      : DEFAULT_ITINERARY.map((item) => ({ ...item }));

    if (needsItinerary1212Migration) {
      itinerary = DEFAULT_ITINERARY.map((item) => ({ ...item }));
      if (!settings.startDate || settings.startDate.includes('-12-18')) {
        settings = { ...settings, startDate: '2026-12-12', endDate: '2026-12-13' };
      }
      localStorage.setItem(ITINERARY_1212_MIGRATION_KEY, '1');
    }

    return {
      families,
      advances,
      expenses,
      qrAccounts,
      itinerary,
      settlements,
      settings,
      logs,
    };
  } catch {
    const fresh = createSampleState();
    if (savedTheme) fresh.settings.theme = savedTheme;
    return fresh;
  }
}

async function checkIsVerifiedAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (
    user.emailVerified &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function makeLogEntry(
  action: AuditLog['action'],
  entity: AuditLog['entity'],
  logSummary: string
): AuditLog {
  return {
    id: createId('log'),
    timestamp: new Date().toISOString(),
    action,
    entity,
    summary: logSummary,
  };
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<
    ExpenseCategory | 'all'
  >('all');

  // Firebase Auth & Admin verification
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isVerifiedAdminUser, setIsVerifiedAdminUser] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const isAdmin = isVerifiedAdminUser && adminUnlocked;
  const [showAdminPinModal, setShowAdminPinModal] = useState(false);

  // Cloud sync state
  const [cloudRootChecked, setCloudRootChecked] = useState(false);
  const [cloudExists, setCloudExists] = useState(false);
  const cloudExistsRef = useRef(false);
  const hasSeededRef = useRef(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const pendingCloudRef = useRef<{
    families?: Family[];
    advances?: Advance[];
    expenses?: Expense[];
    itinerary?: ItineraryItem[];
    qrAccounts?: QrAccount[];
    settlements?: Record<string, SettlementStatus>;
    logs?: AuditLog[];
  }>({});

  // Modals
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [familyModal, setFamilyModal] = useState<{ open: boolean; editing: Family | null }>({
    open: false,
    editing: null,
  });
  const [advanceModal, setAdvanceModal] = useState<{
    open: boolean;
    editing: Advance | null;
    defaultFamilyId?: string;
    defaultType?: 'advance' | 'withdraw';
  }>({ open: false, editing: null });
  const [expenseModal, setExpenseModal] = useState<{
    open: boolean;
    editing: Expense | null;
    defaultFamilyId?: string;
  }>({ open: false, editing: null });
  const [itineraryModal, setItineraryModal] = useState<{
    open: boolean;
    editing: ItineraryItem | null;
  }>({ open: false, editing: null });
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);

  // Toast with optional Undo
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string, undoSnapshot?: AppState) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, undoSnapshot });
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      undoSnapshot ? 6000 : 2800
    );
  }, []);

  const runCloudWrite = useCallback(
    async (task: () => Promise<void>, fallbackMessage = 'Không thể đồng bộ lên đám mây.') => {
      try {
        await task();
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
        if (msg.includes('quota') || msg.includes('resource-exhausted')) {
          showToast('Hạn mức lưu trữ hôm nay đã đầy — dữ liệu sẽ đồng bộ lại khi hạn mức đặt lại.');
        } else if (msg.includes('permission') || msg.includes('insufficient')) {
          showToast('Tài khoản hiện tại chưa được cấp quyền ghi dữ liệu Admin.');
        } else {
          showToast(fallbackMessage);
        }
      }
    },
    [showToast]
  );

  // Monitor Firebase Auth state
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      if (!user) {
        setIsVerifiedAdminUser(false);
        return;
      }
      const verified = await checkIsVerifiedAdmin(user);
      if (!active) return;
      setIsVerifiedAdminUser(verified);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Subscribe to shared public trip in real time (no login required to view)
  useEffect(() => {
    const unsub = subscribeToSharedTrip({
      onTripRoot: (exists, remoteSettings) => {
        setCloudRootChecked(true);
        cloudExistsRef.current = exists;
        setCloudExists(exists);
        if (!exists) return;

        const buffered = pendingCloudRef.current;
        pendingCloudRef.current = {};

        setState((prev) => ({
          ...prev,
          ...(buffered.families ? { families: buffered.families } : {}),
          ...(buffered.advances ? { advances: buffered.advances } : {}),
          ...(buffered.expenses ? { expenses: buffered.expenses } : {}),
          ...(buffered.itinerary ? { itinerary: buffered.itinerary } : {}),
          ...(buffered.qrAccounts ? { qrAccounts: buffered.qrAccounts } : {}),
          ...(buffered.settlements ? { settlements: buffered.settlements } : {}),
          ...(buffered.logs ? { logs: buffered.logs } : {}),
          settings: remoteSettings
            ? {
                ...prev.settings,
                ...remoteSettings,
                // Keep device-local theme & private PIN intact
                theme: prev.settings.theme,
                adminPin: prev.settings.adminPin,
                hasCustomPin: prev.settings.hasCustomPin,
              }
            : prev.settings,
        }));
      },
      onFamilies: (families) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.families = families;
          return;
        }
        setState((prev) => ({ ...prev, families }));
      },
      onAdvances: (advances) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.advances = advances;
          return;
        }
        setState((prev) => ({ ...prev, advances }));
      },
      onExpenses: (expenses) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.expenses = expenses;
          return;
        }
        setState((prev) => ({ ...prev, expenses }));
      },
      onItinerary: (itinerary) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.itinerary = itinerary;
          return;
        }
        setState((prev) => ({ ...prev, itinerary }));
      },
      onQrAccounts: (qrAccounts) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.qrAccounts = qrAccounts;
          return;
        }
        setState((prev) => ({ ...prev, qrAccounts }));
      },
      onSettlements: (settlements) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.settlements = settlements;
          return;
        }
        setState((prev) => ({ ...prev, settlements }));
      },
      onLogs: (logs) => {
        if (!cloudExistsRef.current) {
          pendingCloudRef.current.logs = logs;
          return;
        }
        setState((prev) => ({ ...prev, logs }));
      },
    });
    return () => unsub();
  }, []);

  // Subscribe to private admin PIN config ONLY when verified Admin is signed in
  useEffect(() => {
    if (!isVerifiedAdminUser) return;
    const unsub = subscribeToPrivateConfig((adminPin, hasCustomPin) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, adminPin, hasCustomPin },
      }));
    });
    return () => unsub();
  }, [isVerifiedAdminUser]);

  // One-time initial seed when Admin signs in for the first time and Cloud is empty
  useEffect(() => {
    if (!isVerifiedAdminUser || !cloudRootChecked || cloudExists || hasSeededRef.current) {
      return;
    }
    hasSeededRef.current = true;
    setIsSyncingCloud(true);
    const seedState = stateRef.current;
    replaceFullTripCloud(seedState, false)
      .then(() => {
        showToast('Đã khởi tạo & đồng bộ dữ liệu chuyến đi lên đám mây');
      })
      .catch((err) => {
        hasSeededRef.current = false;
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('quota') || msg.includes('resource-exhausted')) {
          showToast('Hạn mức lưu trữ hôm nay đã đầy, vui lòng thử lại sau.');
        } else {
          showToast('Chưa thể tự động đồng bộ lần đầu — hãy bấm Đồng bộ trong Cài đặt.');
        }
      })
      .finally(() => {
        setIsSyncingCloud(false);
      });
  }, [isVerifiedAdminUser, cloudRootChecked, cloudExists, showToast]);

  const unlockAdmin = () => {
    setAdminUnlocked(true);
    setShowAdminPinModal(false);
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    showToast('Đã mở quyền quản trị (Admin)');
  };

  const lockAdmin = () => {
    setAdminUnlocked(false);
    setShowQuickAdd(false);
    setFamilyModal({ open: false, editing: null });
    setAdvanceModal({ open: false, editing: null });
    setExpenseModal({ open: false, editing: null });
    setItineraryModal({ open: false, editing: null });
    setConfirmState(null);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    showToast('Đã khóa về chế độ Xem (Gia đình)');
  };

  const handleGoogleAdminSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const verified = await checkIsVerifiedAdmin(cred.user);
      setFirebaseUser(cred.user);
      setIsVerifiedAdminUser(verified);
      if (verified) {
        setAdminUnlocked(true);
        setShowAdminPinModal(false);
        try {
          sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
        } catch {
          // ignore
        }
        showToast('Đã đăng nhập Admin & bật đồng bộ đám mây');
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Trình duyệt đang chặn cửa sổ bật lên (popup). Hãy cho phép popup rồi thử lại.');
      } else {
        setAuthError('Đăng nhập Google thất bại. Vui lòng thử lại.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setFirebaseUser(null);
    setIsVerifiedAdminUser(false);
    setAdminUnlocked(false);
    setShowQuickAdd(false);
    setFamilyModal({ open: false, editing: null });
    setAdvanceModal({ open: false, editing: null });
    setExpenseModal({ open: false, editing: null });
    setItineraryModal({ open: false, editing: null });
    setConfirmState(null);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    showToast('Đã đăng xuất tài khoản Google Admin');
  };

  // Keep localStorage as a fast local cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors in local cache when cloud is active
    }
  }, [state]);

  // Sync Tailwind v4 .dark class on <html> and save theme locally per device
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.settings.theme);
    } catch {
      // ignore
    }
  }, [state.settings.theme]);

  const summary = useMemo(() => calculateSummary(state), [state]);

  // Handlers: Families
  const handleSaveFamily = (family: Family, isEdit: boolean) => {
    const log = makeLogEntry(
      isEdit ? 'edit' : 'add',
      'family',
      isEdit
        ? `Cập nhật ${family.name} (${family.adults} lớn, ${family.children} nhỏ)`
        : `Thêm ${family.name} (${family.adults} lớn, ${family.children} nhỏ)`
    );
    const existingIdx = state.families.findIndex((f) => f.id === family.id);
    const order = isEdit && existingIdx >= 0 ? existingIdx : state.families.length;

    setState((prev) => ({
      ...prev,
      families: isEdit
        ? prev.families.map((f) => (f.id === family.id ? family : f))
        : [...prev.families, family],
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveFamilyCloud(family, order, log));
    setFamilyModal({ open: false, editing: null });
    showToast(isEdit ? `Đã cập nhật ${family.name}` : `Đã thêm ${family.name}`);
  };

  const handleAdjustMembers = (
    familyId: string,
    field: 'adults' | 'children',
    delta: number
  ) => {
    const idx = state.families.findIndex((f) => f.id === familyId);
    const target = idx >= 0 ? state.families[idx] : undefined;
    if (!target) return;
    const nextVal = Math.max(0, target[field] + delta);
    if (nextVal === target[field]) return;
    const updated: Family = { ...target, [field]: nextVal };
    const log = makeLogEntry(
      'edit',
      'family',
      `Điều chỉnh ${updated.name}: ${updated.adults} lớn, ${updated.children} nhỏ`
    );

    setState((prev) => ({
      ...prev,
      families: prev.families.map((f) => (f.id === familyId ? updated : f)),
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveFamilyCloud(updated, idx, log));
  };

  const handleToggleRoom = (familyId: string) => {
    const idx = state.families.findIndex((f) => f.id === familyId);
    const target = idx >= 0 ? state.families[idx] : undefined;
    if (!target) return;
    const nextHasRoom = !target.hasRoom;
    const nextRooms = nextHasRoom ? Math.max(1, target.rooms || 1) : 0;
    const updated: Family = { ...target, hasRoom: nextHasRoom, rooms: nextRooms };
    const log = makeLogEntry(
      'edit',
      'family',
      nextHasRoom
        ? `Đánh dấu ${updated.name} có phòng lưu trú (${nextRooms} phòng)`
        : `Bỏ chia tiền lưu trú cho ${updated.name}`
    );

    setState((prev) => ({
      ...prev,
      families: prev.families.map((f) => (f.id === familyId ? updated : f)),
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveFamilyCloud(updated, idx, log));
  };

  const handleAdjustRooms = (familyId: string, delta: number) => {
    const idx = state.families.findIndex((f) => f.id === familyId);
    const target = idx >= 0 ? state.families[idx] : undefined;
    if (!target || !target.hasRoom) return;
    const currentRooms = Math.max(1, target.rooms || 1);
    const nextRooms = Math.max(1, Math.min(20, currentRooms + delta));
    if (nextRooms === currentRooms) return;
    const updated: Family = { ...target, hasRoom: true, rooms: nextRooms };
    const log = makeLogEntry(
      'edit',
      'family',
      `Điều chỉnh số phòng ${updated.name}: ${nextRooms} phòng`
    );

    setState((prev) => ({
      ...prev,
      families: prev.families.map((f) => (f.id === familyId ? updated : f)),
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveFamilyCloud(updated, idx, log));
  };

  const handleDeleteFamily = (family: Family) => {
    setConfirmState({
      title: `Xóa ${family.name}?`,
      description:
        'Các khoản ứng và khoản chi gắn với gia đình này cũng sẽ bị xóa. Bạn có thể bấm Hoàn tác ngay sau khi xóa.',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const advanceIds = snapshot.advances
          .filter((a) => a.familyId === family.id)
          .map((a) => a.id);
        const expenseIds = snapshot.expenses
          .filter((e) => e.familyId === family.id)
          .map((e) => e.id);
        const log = makeLogEntry('delete', 'family', `Đã xóa ${family.name}`);

        setState((prev) => {
          const nextSettlements = { ...(prev.settlements || {}) };
          delete nextSettlements[family.id];
          return {
            ...prev,
            families: prev.families.filter((f) => f.id !== family.id),
            advances: prev.advances.filter((a) => a.familyId !== family.id),
            expenses: prev.expenses.filter((e) => e.familyId !== family.id),
            settlements: nextSettlements,
            logs: [log, ...prev.logs].slice(0, 120),
          };
        });
        void runCloudWrite(() =>
          deleteFamilyCascadeCloud(family.id, advanceIds, expenseIds, log)
        );
        setConfirmState(null);
        showToast(`Đã xóa ${family.name}`, snapshot);
      },
    });
  };

  // Handlers: Advances & Withdrawals
  const handleSaveAdvance = (advance: Advance, isEdit: boolean) => {
    const famName =
      state.families.find((f) => f.id === advance.familyId)?.name || 'Không rõ';
    const isWithdraw = advance.type === 'withdraw';
    const typeLabel = isWithdraw ? 'khoản trích từ quỹ' : 'khoản ứng';
    const log = makeLogEntry(
      isEdit ? 'edit' : 'add',
      'advance',
      isEdit
        ? `Sửa ${typeLabel} ${formatVND(advance.amount)} — ${famName}`
        : `${isWithdraw ? 'Trích từ quỹ' : 'Thêm khoản ứng'} ${formatVND(advance.amount)} — ${famName}`
    );

    setState((prev) => ({
      ...prev,
      advances: isEdit
        ? prev.advances.map((a) => (a.id === advance.id ? advance : a))
        : [advance, ...prev.advances],
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveAdvanceCloud(advance, log));
    setAdvanceModal({ open: false, editing: null });
    showToast(
      isEdit
        ? `Đã cập nhật ${typeLabel}`
        : `${isWithdraw ? 'Đã trích từ quỹ' : 'Đã thêm khoản ứng'} ${formatVND(advance.amount)}`
    );
  };

  const handleDeleteAdvance = (advance: Advance) => {
    const famName =
      state.families.find((f) => f.id === advance.familyId)?.name || 'Không rõ';
    const isWithdraw = advance.type === 'withdraw';
    const typeLabel = isWithdraw ? 'khoản trích quỹ' : 'khoản ứng';
    setConfirmState({
      title: `Xóa ${typeLabel} này?`,
      description: `Xóa ${typeLabel} ${formatVND(advance.amount)} của ${famName}. Bạn có thể hoàn tác ngay sau đó.`,
      onConfirm: () => {
        const snapshot = stateRef.current;
        const log = makeLogEntry(
          'delete',
          'advance',
          `Xóa ${typeLabel} ${formatVND(advance.amount)} — ${famName}`
        );
        setState((prev) => ({
          ...prev,
          advances: prev.advances.filter((a) => a.id !== advance.id),
          logs: [log, ...prev.logs].slice(0, 120),
        }));
        void runCloudWrite(() => deleteAdvanceCloud(advance.id, log));
        setConfirmState(null);
        showToast(`Đã xóa ${typeLabel}`, snapshot);
      },
    });
  };

  // Handlers: Expenses
  const handleSaveExpense = (
    expense: Expense,
    isEdit: boolean,
    alsoCountAsAdvance = false
  ) => {
    const isFromFund = expense.familyId === FUND_PAYER_ID;
    const famName = isFromFund
      ? FUND_PAYER_LABEL
      : state.families.find((f) => f.id === expense.familyId)?.name || 'Không rõ';
    const shouldAddAdvance = !isEdit && alsoCountAsAdvance && !isFromFund;
    const total = expense.quantity * expense.unitPrice;
    const linkedAdvance: Advance | undefined = shouldAddAdvance
      ? {
          id: createId('adv'),
          familyId: expense.familyId,
          amount: total,
          type: 'advance',
          dateTime: expense.dateTime,
          note: `Tự trả tiền túi: ${expense.title}`,
        }
      : undefined;
    const log = makeLogEntry(
      isEdit ? 'edit' : 'add',
      'expense',
      isEdit
        ? `Sửa khoản chi "${expense.title}" (${formatVND(total)}) — ${famName}`
        : `Thêm khoản chi "${expense.title}" (${formatVND(total)}) — ${famName}${
            shouldAddAdvance ? ' (tính vào tiền ứng)' : ''
          }`
    );

    setState((prev) => ({
      ...prev,
      expenses: isEdit
        ? prev.expenses.map((e) => (e.id === expense.id ? expense : e))
        : [expense, ...prev.expenses],
      advances: linkedAdvance ? [linkedAdvance, ...prev.advances] : prev.advances,
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveExpenseCloud(expense, linkedAdvance, log));
    setExpenseModal({ open: false, editing: null });
    showToast(
      isEdit ? 'Đã cập nhật khoản chi' : `Đã thêm "${expense.title}" (${formatVND(total)})`
    );
  };

  const handleSetSettlement = (
    familyId: string,
    settled: boolean,
    netBalance: number
  ) => {
    const famName =
      state.families.find((f) => f.id === familyId)?.name || 'Không rõ';
    const isCollect = netBalance > 500;
    const roundedAmt = Math.round(netBalance);
    const label = settled
      ? isCollect
        ? `Đã thu ${formatVND(roundedAmt)}`
        : `Đã hoàn trả ${formatVND(Math.abs(roundedAmt))}`
      : isCollect
      ? 'Chưa thu'
      : 'Chưa hoàn trả';
    const nextStatus: SettlementStatus = settled
      ? {
          settled: true,
          settledAt: new Date().toISOString(),
          amount: roundedAmt,
        }
      : { settled: false };
    const log = makeLogEntry(
      'edit',
      'family',
      `Trạng thái thanh toán ${famName}: ${label}`
    );

    setState((prev) => ({
      ...prev,
      settlements: {
        ...(prev.settlements || {}),
        [familyId]: nextStatus,
      },
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveSettlementCloud(familyId, nextStatus, log));
    showToast(`${famName}: ${label}`);
  };

  const handleDeleteExpense = (expense: Expense) => {
    const total = expense.quantity * expense.unitPrice;
    setConfirmState({
      title: 'Xóa khoản chi này?',
      description: `Xóa "${expense.title}" (${formatVND(total)}). Mọi số liệu chia tiền sẽ tự tính lại.`,
      onConfirm: () => {
        const snapshot = stateRef.current;
        const log = makeLogEntry(
          'delete',
          'expense',
          `Xóa khoản chi "${expense.title}" (${formatVND(total)})`
        );
        setState((prev) => ({
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== expense.id),
          logs: [log, ...prev.logs].slice(0, 120),
        }));
        void runCloudWrite(() => deleteExpenseCloud(expense.id, log));
        setConfirmState(null);
        showToast('Đã xóa khoản chi', snapshot);
      },
    });
  };

  // Handlers: QR Accounts
  const handleSaveQrAccount = (account: QrAccount, isEdit: boolean) => {
    const shouldDefault = state.qrAccounts.length === 0 ? true : account.isDefault;
    const nextAcc = { ...account, isDefault: shouldDefault };
    const nextList = isEdit
      ? state.qrAccounts.map((q) =>
          q.id === account.id ? nextAcc : shouldDefault ? { ...q, isDefault: false } : q
        )
      : [
          ...state.qrAccounts.map((q) => (shouldDefault ? { ...q, isDefault: false } : q)),
          nextAcc,
        ];
    const log = makeLogEntry(
      isEdit ? 'edit' : 'add',
      'qr',
      `${isEdit ? 'Cập nhật' : 'Thêm'} mã QR "${account.label}"`
    );

    setState((prev) => ({
      ...prev,
      qrAccounts: nextList,
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() =>
      saveQrAccountsCloud(shouldDefault ? nextList : [nextAcc], [], log)
    );
    showToast(isEdit ? 'Đã cập nhật mã QR' : 'Đã thêm mã QR mới');
  };

  const handleDeleteQrAccount = (account: QrAccount) => {
    setConfirmState({
      title: `Xóa mã QR "${account.label}"?`,
      description: 'Bạn có thể hoàn tác ngay sau khi xóa.',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const remaining = snapshot.qrAccounts.filter((q) => q.id !== account.id);
        let promoted: QrAccount | null = null;
        if (remaining.length > 0 && !remaining.some((q) => q.isDefault)) {
          promoted = { ...remaining[0], isDefault: true };
          remaining[0] = promoted;
        }
        const log = makeLogEntry('delete', 'qr', `Xóa mã QR "${account.label}"`);

        setState((prev) => ({
          ...prev,
          qrAccounts: remaining,
          logs: [log, ...prev.logs].slice(0, 120),
        }));
        void runCloudWrite(() =>
          saveQrAccountsCloud(promoted ? [promoted] : [], [account.id], log)
        );
        setConfirmState(null);
        showToast('Đã xóa mã QR', snapshot);
      },
    });
  };

  const handleSetDefaultQr = (id: string) => {
    const nextList = state.qrAccounts.map((q) => ({ ...q, isDefault: q.id === id }));
    setState((prev) => ({
      ...prev,
      qrAccounts: nextList,
    }));
    void runCloudWrite(() => saveQrAccountsCloud(nextList));
    showToast('Đã đặt làm mã QR mặc định');
  };

  const handleToggleActiveQr = (id: string) => {
    const target = state.qrAccounts.find((q) => q.id === id);
    if (!target) return;
    const updated = { ...target, isActive: !target.isActive };
    setState((prev) => ({
      ...prev,
      qrAccounts: prev.qrAccounts.map((q) => (q.id === id ? updated : q)),
    }));
    void runCloudWrite(() => saveQrAccountsCloud([updated]));
  };

  // Handlers: Itinerary
  const handleSaveItinerary = (item: ItineraryItem, isEdit: boolean) => {
    const log = makeLogEntry(
      isEdit ? 'edit' : 'add',
      'itinerary',
      isEdit
        ? `Cập nhật lộ trình "${item.title}" (${item.location})`
        : `Thêm chặng lộ trình "${item.title}" (${item.location})`
    );
    setState((prev) => ({
      ...prev,
      itinerary: (isEdit
        ? prev.itinerary.map((it) => (it.id === item.id ? item : it))
        : [...prev.itinerary, item]
      ).sort(compareItineraryItems),
      logs: [log, ...prev.logs].slice(0, 120),
    }));
    void runCloudWrite(() => saveItineraryCloud(item, log));
    setItineraryModal({ open: false, editing: null });
    showToast(isEdit ? 'Đã cập nhật chặng lộ trình' : `Đã thêm chặng "${item.title}"`);
  };

  const handleDeleteItinerary = (item: ItineraryItem) => {
    setConfirmState({
      title: `Xóa chặng "${item.title}"?`,
      description: `Xóa mốc lộ trình tại ${item.location}. Bạn có thể bấm Hoàn tác ngay sau khi xóa.`,
      onConfirm: () => {
        const snapshot = stateRef.current;
        const log = makeLogEntry(
          'delete',
          'itinerary',
          `Xóa chặng lộ trình "${item.title}"`
        );
        setState((prev) => ({
          ...prev,
          itinerary: prev.itinerary.filter((it) => it.id !== item.id),
          logs: [log, ...prev.logs].slice(0, 120),
        }));
        void runCloudWrite(() => deleteItineraryCloud(item.id, log));
        setConfirmState(null);
        showToast('Đã xóa chặng lộ trình', snapshot);
      },
    });
  };

  // Handlers: Settings, Cloud Sync & Share
  const handleUpdateSettings = (partial: Partial<TripSettings>, logSummary: string) => {
    const keys = Object.keys(partial);
    const isThemeOnly = keys.length === 1 && 'theme' in partial;
    if (isThemeOnly) {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, theme: partial.theme! },
      }));
      return;
    }

    const nextSettings: TripSettings = { ...state.settings, ...partial };
    const log = makeLogEntry('settings', 'settings', logSummary);
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
      logs: [log, ...prev.logs].slice(0, 120),
    }));

    const hasPinChange = 'adminPin' in partial || 'hasCustomPin' in partial;
    const hasPublicChange = keys.some(
      (k) => k !== 'adminPin' && k !== 'hasCustomPin' && k !== 'theme'
    );

    if (hasPublicChange && hasPinChange) {
      void runCloudWrite(async () => {
        await saveTripSettingsCloud(nextSettings, log);
        await savePrivatePinCloud(nextSettings.adminPin, nextSettings.hasCustomPin);
      });
    } else if (hasPinChange) {
      void runCloudWrite(() =>
        savePrivatePinCloud(nextSettings.adminPin, nextSettings.hasCustomPin, log)
      );
    } else if (hasPublicChange) {
      void runCloudWrite(() => saveTripSettingsCloud(nextSettings, log));
    }
  };

  const handleSyncToCloud = async () => {
    if (!isAdmin || isSyncingCloud) return;
    setIsSyncingCloud(true);
    try {
      await replaceFullTripCloud(stateRef.current, true);
      showToast('Đã đồng bộ toàn bộ dữ liệu lên đám mây!');
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('quota') || msg.includes('resource-exhausted')) {
        showToast('Hạn mức lưu trữ hôm nay đã đầy, vui lòng thử lại sau.');
      } else {
        showToast('Đồng bộ thất bại. Vui lòng thử lại.');
      }
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleApplyDefaultItinerary = () => {
    if (!isAdmin) return;
    setConfirmState({
      title: 'Nạp lộ trình 12/12 – 13/12/2026?',
      description:
        'Danh sách chặng lộ trình sẽ được cập nhật thành 8 chặng (12/12 – 13/12/2026) và đồng bộ cho mọi người xem. Dữ liệu gia đình & chi tiêu vẫn giữ nguyên.',
      confirmLabel: 'Nạp lộ trình',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const freshItinerary = DEFAULT_ITINERARY.map((item) => ({ ...item }));
        const nextSettings: TripSettings = {
          ...snapshot.settings,
          startDate: '2026-12-12',
          endDate: '2026-12-13',
        };
        const log = makeLogEntry(
          'edit',
          'itinerary',
          'Cập nhật lộ trình 8 chặng ngày 12/12 – 13/12/2026'
        );

        setState((prev) => ({
          ...prev,
          itinerary: freshItinerary,
          settings: nextSettings,
          logs: [log, ...prev.logs].slice(0, 120),
        }));
        setIsSyncingCloud(true);
        void runCloudWrite(async () => {
          try {
            await replaceItineraryOnlyCloud(freshItinerary, log);
            await saveTripSettingsCloud(nextSettings);
          } finally {
            setIsSyncingCloud(false);
          }
        });
        setConfirmState(null);
        showToast('Đã cập nhật & đồng bộ lộ trình 12/12 – 13/12', snapshot);
      },
    });
  };

  const handleShareSummary = async () => {
    const text = buildShareText(state, summary);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Đã sao chép tổng kết — dán vào Zalo / Messenger để gửi!');
    } catch {
      showToast('Không thể sao chép tự động trên trình duyệt này.');
    }
  };

  const handleResetSample = () => {
    setConfirmState({
      title: 'Khôi phục dữ liệu mẫu?',
      description:
        'Toàn bộ dữ liệu hiện tại sẽ được khôi phục về danh sách 7 gia đình mặc định (1.500.000đ tiền ứng) và đồng bộ lên đám mây. Bạn có thể bấm Hoàn tác ngay sau đó.',
      confirmLabel: 'Khôi phục mẫu',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const sample = createSampleState();
        sample.settings.theme = snapshot.settings.theme;
        sample.settings.adminPin = snapshot.settings.adminPin;
        sample.settings.hasCustomPin = snapshot.settings.hasCustomPin;
        setState(sample);
        setIsSyncingCloud(true);
        void runCloudWrite(async () => {
          try {
            await replaceFullTripCloud(sample, true);
          } finally {
            setIsSyncingCloud(false);
          }
        });
        setConfirmState(null);
        showToast('Đã khôi phục dữ liệu mẫu', snapshot);
      },
    });
  };

  const handleClearAllData = () => {
    setConfirmState({
      title: 'Xóa toàn bộ dữ liệu?',
      description:
        'Xóa sạch danh sách gia đình, khoản ứng và khoản chi để tạo chuyến đi mới hoàn toàn.',
      confirmLabel: 'Xóa tất cả',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const log = makeLogEntry('reset', 'system', 'Đã xóa toàn bộ dữ liệu chuyến đi');
        const cleared: AppState = {
          ...snapshot,
          families: [],
          advances: [],
          expenses: [],
          itinerary: [],
          settlements: {},
          logs: [log],
        };
        setState(cleared);
        setIsSyncingCloud(true);
        void runCloudWrite(async () => {
          try {
            await replaceFullTripCloud(cleared, true);
          } finally {
            setIsSyncingCloud(false);
          }
        });
        setConfirmState(null);
        showToast('Đã xóa toàn bộ dữ liệu', snapshot);
      },
    });
  };

  const openAddExpense = (familyId?: string) => {
    if (state.families.length === 0) {
      showToast('Hãy thêm ít nhất 1 gia đình trước khi thêm khoản chi.');
      setFamilyModal({ open: true, editing: null });
      return;
    }
    setExpenseModal({ open: true, editing: null, defaultFamilyId: familyId });
  };

  const openAddAdvance = (
    familyId?: string,
    defaultType: 'advance' | 'withdraw' = 'advance'
  ) => {
    if (state.families.length === 0) {
      showToast('Hãy thêm ít nhất 1 gia đình trước khi ghi nhận tiền quỹ.');
      setFamilyModal({ open: true, editing: null });
      return;
    }
    setAdvanceModal({ open: true, editing: null, defaultFamilyId: familyId, defaultType });
  };

  const navItems: { key: TabKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: 'Trang chủ', icon: Home },
    { key: 'expenses', label: 'Chi tiêu', icon: Receipt },
    { key: 'qr', label: 'Mã QR', icon: QrCode },
    { key: 'settings', label: 'Cài đặt', icon: Settings },
  ];

  const toggleTheme = () => {
    const next = state.settings.theme === 'dark' ? 'light' : 'dark';
    handleUpdateSettings(
      { theme: next },
      `Chuyển sang giao diện ${next === 'dark' ? 'Tối' : 'Sáng'}`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F8] dark:bg-[#0B1215] text-slate-900 dark:text-slate-100 transition-colors">
      {/* TOP BAR — Desktop: 3-zone contract | Mobile: compact 48px bar */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/90 dark:bg-[#0F181D]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-base md:text-lg font-bold tracking-tight text-[#0E7C86] dark:text-[#22B8C7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kế Hoạch Du Lịch
          </button>

          {/* Zone 2: Desktop single-line navigation links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-7 text-sm font-semibold"
          >
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (item.key === 'expenses') setExpenseCategoryFilter('all');
                    setActiveTab(item.key);
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#0E7C86] dark:text-[#22B8C7] border-[#0E7C86] dark:border-[#22B8C7]'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (desktop) / Admin & Theme (mobile) */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={lockAdmin}
                  title="Đang ở chế độ Admin — bấm để khóa lại"
                  aria-label="Khóa chế độ Admin"
                  className="hidden md:inline-flex min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(true)}
                  className="hidden md:inline-flex min-h-[40px] px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0C636C] text-white text-sm font-semibold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm nhanh</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowAdminPinModal(true)}
                className="hidden md:inline-flex min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Lock className="w-4 h-4" />
                <span>Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (isAdmin ? lockAdmin() : setShowAdminPinModal(true))}
              aria-label={isAdmin ? 'Khóa chế độ Admin' : 'Đăng nhập Admin'}
              title={isAdmin ? 'Đang mở Admin (bấm để khóa)' : 'Đăng nhập Admin'}
              className={`md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
                isAdmin
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                state.settings.theme === 'dark'
                  ? 'Chuyển sang giao diện sáng'
                  : 'Chuyển sang giao diện tối'
              }
              className="md:hidden min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {state.settings.theme === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-28 md:pb-12">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'home' && (
              <HomeView
                state={state}
                summary={summary}
                isAdmin={isAdmin}
                onOpenQr={() => setActiveTab('qr')}
                onViewAllExpenses={(cat) => {
                  setExpenseCategoryFilter(cat || 'all');
                  setActiveTab('expenses');
                }}
                onAddFamily={() => isAdmin && setFamilyModal({ open: true, editing: null })}
                onEditFamily={(family) =>
                  isAdmin && setFamilyModal({ open: true, editing: family })
                }
                onDeleteFamily={(family) => isAdmin && handleDeleteFamily(family)}
                onAdjustMembers={(id, field, delta) =>
                  isAdmin && handleAdjustMembers(id, field, delta)
                }
                onToggleRoom={(id) => isAdmin && handleToggleRoom(id)}
                onAdjustRooms={(id, delta) => isAdmin && handleAdjustRooms(id, delta)}
                onAddAdvance={(familyId, defaultType) =>
                  isAdmin && openAddAdvance(familyId, defaultType)
                }
                onEditAdvance={(advance) =>
                  isAdmin && setAdvanceModal({ open: true, editing: advance })
                }
                onDeleteAdvance={(advance) => isAdmin && handleDeleteAdvance(advance)}
                onAddExpense={(familyId) => isAdmin && openAddExpense(familyId)}
                onEditExpense={(expense) =>
                  isAdmin && setExpenseModal({ open: true, editing: expense })
                }
                onDeleteExpense={(expense) => isAdmin && handleDeleteExpense(expense)}
                onAddItinerary={() =>
                  isAdmin && setItineraryModal({ open: true, editing: null })
                }
                onEditItinerary={(item) =>
                  isAdmin && setItineraryModal({ open: true, editing: item })
                }
                onDeleteItinerary={(item) => isAdmin && handleDeleteItinerary(item)}
                onShareSummary={handleShareSummary}
              />
            )}

            {activeTab === 'expenses' && (
              <ExpensesView
                state={state}
                summary={summary}
                isAdmin={isAdmin}
                initialCategoryFilter={expenseCategoryFilter}
                onClearInitialFilter={() => setExpenseCategoryFilter('all')}
                onAddExpense={() => isAdmin && openAddExpense()}
                onEditExpense={(expense) =>
                  isAdmin && setExpenseModal({ open: true, editing: expense })
                }
                onDeleteExpense={(expense) => isAdmin && handleDeleteExpense(expense)}
                onAddAdvance={() => isAdmin && openAddAdvance()}
                onEditAdvance={(advance) =>
                  isAdmin && setAdvanceModal({ open: true, editing: advance })
                }
                onDeleteAdvance={(advance) => isAdmin && handleDeleteAdvance(advance)}
                onSetSettlement={(familyId, settled, netBalance) =>
                  isAdmin && handleSetSettlement(familyId, settled, netBalance)
                }
              />
            )}

            {activeTab === 'qr' && (
              <QrView
                qrAccounts={state.qrAccounts}
                settings={state.settings}
                isAdmin={isAdmin}
                onSaveQrAccount={(acc, edit) => isAdmin && handleSaveQrAccount(acc, edit)}
                onDeleteQrAccount={(acc) => isAdmin && handleDeleteQrAccount(acc)}
                onSetDefaultQr={(id) => isAdmin && handleSetDefaultQr(id)}
                onToggleActiveQr={(id) => isAdmin && handleToggleActiveQr(id)}
                onNotify={(msg) => showToast(msg)}
                onUpdatePin={(newPin) => {
                  if (!isAdmin) return;
                  handleUpdateSettings(
                    { adminPin: newPin, hasCustomPin: true },
                    'Đã đặt mã PIN quản trị QR mới'
                  );
                  showToast('Đã lưu mã PIN quản trị mới');
                }}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                state={state}
                summary={summary}
                isAdmin={isAdmin}
                adminEmail={firebaseUser?.email}
                isSyncingCloud={isSyncingCloud}
                onSyncToCloud={() => isAdmin && void handleSyncToCloud()}
                onApplyDefaultItinerary={() => isAdmin && handleApplyDefaultItinerary()}
                onRequestAdmin={() => setShowAdminPinModal(true)}
                onLogoutAdmin={lockAdmin}
                onUpdateSettings={(partial, logSummary) => {
                  const isThemeOnly =
                    Object.keys(partial).length === 1 && 'theme' in partial;
                  if (!isAdmin && !isThemeOnly) return;
                  handleUpdateSettings(partial, logSummary);
                }}
                onResetSample={() => isAdmin && handleResetSample()}
                onClearAllData={() => isAdmin && handleClearAllData()}
                onNotify={(msg) => showToast(msg)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* FLOATING "+" BUTTON (chỉ Admin mới thấy) */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => setShowQuickAdd(true)}
          aria-label="Thêm nhanh khoản chi, khoản ứng hoặc gia đình"
          className="md:hidden fixed right-4 bottom-20 z-40 w-14 h-14 rounded-full bg-[#EA580C] hover:bg-[#C2410C] active:scale-95 text-white shadow-lg shadow-orange-600/30 flex items-center justify-center transition-transform cursor-pointer"
        >
          <Plus className="w-7 h-7 stroke-[2.5]" />
        </button>
      )}

      {/* MOBILE BOTTOM TAB BAR */}
      <nav
        aria-label="Thanh điều hướng dưới cùng"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0F181D]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === 'expenses') setExpenseCategoryFilter('all');
                  setActiveTab(item.key);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0E7C86] dark:text-[#22B8C7]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* TOAST + UNDO */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bottom-20 md:bottom-6 z-50 max-w-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 rounded-2xl shadow-xl flex items-center justify-between gap-3"
          >
            <span className="text-sm font-medium leading-snug">{toast.message}</span>
            {toast.undoSnapshot && (
              <button
                type="button"
                onClick={() => {
                  const snap = toast.undoSnapshot!;
                  setState(snap);
                  if (isAdmin) {
                    void runCloudWrite(() => replaceFullTripCloud(snap, true));
                  }
                  setToast(null);
                  showToast('Đã hoàn tác thay đổi');
                }}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-white/15 dark:bg-slate-900/15 hover:bg-white/25 dark:hover:bg-slate-900/25 text-amber-300 dark:text-[#0E7C86] text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Hoàn tác</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}
      {showQuickAdd && (
        <QuickAddModal
          onClose={() => setShowQuickAdd(false)}
          onChooseExpense={() => {
            setShowQuickAdd(false);
            openAddExpense();
          }}
          onChooseAdvance={() => {
            setShowQuickAdd(false);
            openAddAdvance();
          }}
          onChooseFamily={() => {
            setShowQuickAdd(false);
            setFamilyModal({ open: true, editing: null });
          }}
          onChooseItinerary={() => {
            setShowQuickAdd(false);
            setItineraryModal({ open: true, editing: null });
          }}
        />
      )}

      {familyModal.open && (
        <FamilyModal
          initial={familyModal.editing}
          onClose={() => setFamilyModal({ open: false, editing: null })}
          onSave={handleSaveFamily}
        />
      )}

      {advanceModal.open && (
        <AdvanceModal
          initial={advanceModal.editing}
          defaultFamilyId={advanceModal.defaultFamilyId}
          defaultType={advanceModal.defaultType}
          families={state.families}
          onClose={() => setAdvanceModal({ open: false, editing: null })}
          onSave={handleSaveAdvance}
        />
      )}

      {expenseModal.open && (
        <ExpenseModal
          initial={expenseModal.editing}
          defaultFamilyId={expenseModal.defaultFamilyId}
          families={state.families}
          onClose={() => setExpenseModal({ open: false, editing: null })}
          onSave={handleSaveExpense}
        />
      )}

      {itineraryModal.open && (
        <ItineraryModal
          initial={itineraryModal.editing}
          defaultDate={
            state.itinerary.find((it) => it.stopType === 'start')?.startTime.split('T')[0] ||
            state.settings.startDate ||
            undefined
          }
          onClose={() => setItineraryModal({ open: false, editing: null })}
          onSave={handleSaveItinerary}
        />
      )}

      {showAdminPinModal && (
        <AdminPinModal
          expectedPin={state.settings.adminPin}
          isGoogleAdminSignedIn={isVerifiedAdminUser}
          signedInEmail={firebaseUser?.email}
          authBusy={authBusy}
          authError={authError}
          onGoogleSignIn={() => void handleGoogleAdminSignIn()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
          onClose={() => {
            setAuthError('');
            setShowAdminPinModal(false);
          }}
          onSuccess={unlockAdmin}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          onCancel={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
}
