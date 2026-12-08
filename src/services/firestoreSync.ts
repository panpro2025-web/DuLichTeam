import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { BOOTSTRAP_ADMIN_EMAIL, DEFAULT_TRIP_ID } from '../constants';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Advance,
  AppState,
  AuditLog,
  Expense,
  Family,
  ItineraryItem,
  QrAccount,
  SettlementStatus,
  TripSettings,
} from '../types';
import { compareItineraryItems } from '../utils/calculations';

const clip = (val: string | undefined | null, max: number): string =>
  String(val ?? '').trim().slice(0, max);

const safeId = (id: string): string => {
  const cleaned = id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
};

export async function checkUserIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ==================== SERIALIZERS (synced verbatim with firebase-blueprint.json) ====================
function serializeTripSettings(settings: TripSettings) {
  return {
    tripName: clip(settings.tripName || 'Kế Hoạch Du Lịch Chung', 120) || 'Kế Hoạch Du Lịch Chung',
    startDate: clip(settings.startDate, 20),
    endDate: clip(settings.endDate, 20),
    location: clip(settings.location, 160),
    adultWeight: Math.max(0, Math.min(10, Number(settings.adultWeight) || 0)),
    childWeight: Math.max(0, Math.min(10, Number(settings.childWeight) || 0)),
    isPublic: true,
    updatedAt: serverTimestamp(),
  };
}

function serializeFamily(family: Family, settlement?: SettlementStatus) {
  const id = safeId(family.id);
  const settled = Boolean(settlement?.settled);
  const base: Record<string, unknown> = {
    id,
    name: clip(family.name || 'Gia đình', 100) || 'Gia đình',
    adults: Math.max(0, Math.min(50, Math.round(Number(family.adults) || 0))),
    children: Math.max(0, Math.min(50, Math.round(Number(family.children) || 0))),
    hasRoom: Boolean(family.hasRoom),
    rooms: family.hasRoom ? Math.max(1, Math.min(50, Math.round(Number(family.rooms) || 1))) : 0,
    color: clip(family.color || '#0E7C86', 20) || '#0E7C86',
    avatarText: clip(family.avatarText || 'GD', 8) || 'GD',
    settled,
    updatedAt: serverTimestamp(),
  };
  if (settled && settlement?.settledAt) {
    base.settledAt = clip(settlement.settledAt, 40);
  }
  if (settled && typeof settlement?.amount === 'number' && Number.isFinite(settlement.amount)) {
    base.settledAmount = Math.max(-1000000000, Math.min(1000000000, Math.round(settlement.amount)));
  }
  return base;
}

function serializeAdvance(advance: Advance) {
  const id = safeId(advance.id);
  return {
    id,
    familyId: safeId(advance.familyId),
    amount: Math.max(1, Math.min(1000000000, Math.round(Math.abs(Number(advance.amount) || 1)))),
    type: advance.type === 'withdraw' ? 'withdraw' : 'advance',
    dateTime: clip(advance.dateTime, 40),
    note: clip(advance.note, 300),
    updatedAt: serverTimestamp(),
  };
}

function serializeExpense(expense: Expense) {
  const id = safeId(expense.id);
  const allowedCats = ['food', 'fuel', 'lodging', 'tickets', 'other'] as const;
  const cat = allowedCats.includes(expense.category) ? expense.category : 'other';
  const base: Record<string, unknown> = {
    id,
    title: clip(expense.title || 'Khoản chi', 160) || 'Khoản chi',
    quantity: Math.max(0.01, Math.min(10000, Number(expense.quantity) || 1)),
    unitPrice: Math.max(1, Math.min(1000000000, Math.round(Number(expense.unitPrice) || 1))),
    category: cat,
    familyId: safeId(expense.familyId),
    dateTime: clip(expense.dateTime, 40),
    note: clip(expense.note, 400),
    updatedAt: serverTimestamp(),
  };
  if (expense.receiptImage && expense.receiptImage.length <= 600000) {
    base.receiptImage = expense.receiptImage;
  }
  return base;
}

function serializeItineraryItem(item: ItineraryItem) {
  const id = safeId(item.id);
  const stopType =
    item.stopType === 'start' || item.stopType === 'end' ? item.stopType : 'stop';
  const base: Record<string, unknown> = {
    id,
    title: clip(item.title || 'Chặng lộ trình', 160) || 'Chặng lộ trình',
    startTime: clip(item.startTime || new Date().toISOString().slice(0, 16), 40),
    location: clip(item.location, 200),
    stopType,
    updatedAt: serverTimestamp(),
  };
  if (item.endTime) base.endTime = clip(item.endTime, 40);
  if (item.mapLink) base.mapLink = clip(item.mapLink, 500);
  if (item.note) base.note = clip(item.note, 400);
  return base;
}

function serializeQrAccount(qr: QrAccount) {
  const id = safeId(qr.id);
  const base: Record<string, unknown> = {
    id,
    label: clip(qr.label, 120),
    accountName: clip(qr.accountName, 120),
    bankCode: clip(qr.bankCode, 20),
    bankName: clip(qr.bankName, 160),
    accountNumber: clip(qr.accountNumber, 40),
    transferNote: clip(qr.transferNote, 160),
    mode: qr.mode === 'upload' ? 'upload' : 'vietqr',
    isDefault: Boolean(qr.isDefault),
    isActive: qr.isActive !== false,
    updatedAt: serverTimestamp(),
  };
  if (
    typeof qr.defaultAmount === 'number' &&
    Number.isFinite(qr.defaultAmount) &&
    qr.defaultAmount >= 0
  ) {
    base.defaultAmount = Math.min(1000000000, Math.round(qr.defaultAmount));
  }
  if (qr.customImage && qr.customImage.length <= 600000) {
    base.customImage = qr.customImage;
  }
  return base;
}

function serializeLog(log: AuditLog) {
  const id = safeId(log.id);
  return {
    id,
    timestamp: clip(log.timestamp || new Date().toISOString(), 40),
    action: log.action,
    entity: log.entity,
    summary: clip(log.summary || 'Cập nhật dữ liệu', 400) || 'Cập nhật dữ liệu',
  };
}

// ==================== REAL-TIME SUBSCRIPTION ====================
export interface CloudSyncCallbacks {
  onTripRootExists: (exists: boolean) => void;
  onSettings: (
    partial: Pick<
      TripSettings,
      'tripName' | 'startDate' | 'endDate' | 'location' | 'adultWeight' | 'childWeight'
    >
  ) => void;
  onFamilies: (families: Family[], settlements: Record<string, SettlementStatus>) => void;
  onAdvances: (advances: Advance[]) => void;
  onExpenses: (expenses: Expense[]) => void;
  onItinerary: (itinerary: ItineraryItem[]) => void;
  onQrAccounts: (qrAccounts: QrAccount[]) => void;
  onLogs: (logs: AuditLog[]) => void;
  onError?: (err: Error) => void;
}

export function subscribeToTrip(
  callbacks: CloudSyncCallbacks,
  tripId = DEFAULT_TRIP_ID
): Unsubscribe {
  const rootPath = `trips/${tripId}`;
  const subUnsubs: Unsubscribe[] = [];
  let subsAttached = false;

  const detachSubs = () => {
    while (subUnsubs.length > 0) {
      subUnsubs.pop()?.();
    }
    subsAttached = false;
  };

  const handleErr = (error: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(error, op, path);
    } catch (wrapped) {
      if (callbacks.onError && wrapped instanceof Error) {
        callbacks.onError(wrapped);
      }
    }
  };

  const attachSubs = () => {
    if (subsAttached) return;
    subsAttached = true;

    const famPath = `${rootPath}/families`;
    subUnsubs.push(
      onSnapshot(
        query(collection(db, famPath), limit(100)),
        (snap) => {
          const families: Family[] = [];
          const settlements: Record<string, SettlementStatus> = {};
          snap.forEach((d) => {
            const raw = d.data();
            const id = String(raw.id || d.id);
            families.push({
              id,
              name: String(raw.name || ''),
              adults: Number(raw.adults) || 0,
              children: Number(raw.children) || 0,
              hasRoom: Boolean(raw.hasRoom),
              rooms: raw.hasRoom ? Math.max(1, Number(raw.rooms) || 1) : 0,
              color: String(raw.color || '#0E7C86'),
              avatarText: String(raw.avatarText || 'GD'),
            });
            if (raw.settled) {
              settlements[id] = {
                settled: true,
                settledAt: typeof raw.settledAt === 'string' ? raw.settledAt : undefined,
                amount: typeof raw.settledAmount === 'number' ? raw.settledAmount : undefined,
              };
            }
          });
          families.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
          callbacks.onFamilies(families, settlements);
        },
        (err) => handleErr(err, OperationType.LIST, famPath)
      )
    );

    const advPath = `${rootPath}/advances`;
    subUnsubs.push(
      onSnapshot(
        query(collection(db, advPath), limit(500)),
        (snap) => {
          const list: Advance[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              familyId: String(raw.familyId || ''),
              amount: Number(raw.amount) || 0,
              type: raw.type === 'withdraw' ? 'withdraw' : 'advance',
              dateTime: String(raw.dateTime || ''),
              note: String(raw.note || ''),
            };
          });
          list.sort((a, b) => b.dateTime.localeCompare(a.dateTime));
          callbacks.onAdvances(list);
        },
        (err) => handleErr(err, OperationType.LIST, advPath)
      )
    );

    const expPath = `${rootPath}/expenses`;
    subUnsubs.push(
      onSnapshot(
        query(collection(db, expPath), limit(500)),
        (snap) => {
          const list: Expense[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              title: String(raw.title || ''),
              quantity: Number(raw.quantity) || 1,
              unitPrice: Number(raw.unitPrice) || 0,
              category: raw.category || 'other',
              familyId: String(raw.familyId || ''),
              dateTime: String(raw.dateTime || ''),
              note: String(raw.note || ''),
              receiptImage: typeof raw.receiptImage === 'string' ? raw.receiptImage : undefined,
            };
          });
          list.sort((a, b) => b.dateTime.localeCompare(a.dateTime));
          callbacks.onExpenses(list);
        },
        (err) => handleErr(err, OperationType.LIST, expPath)
      )
    );

    const itiPath = `${rootPath}/itinerary`;
    subUnsubs.push(
      onSnapshot(
        query(collection(db, itiPath), limit(200)),
        (snap) => {
          const list: ItineraryItem[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              title: String(raw.title || ''),
              startTime: String(raw.startTime || ''),
              endTime: typeof raw.endTime === 'string' ? raw.endTime : undefined,
              location: String(raw.location || ''),
              mapLink: typeof raw.mapLink === 'string' ? raw.mapLink : undefined,
              note: typeof raw.note === 'string' ? raw.note : undefined,
              stopType:
                raw.stopType === 'start' || raw.stopType === 'end' ? raw.stopType : 'stop',
            };
          });
          list.sort(compareItineraryItems);
          callbacks.onItinerary(list);
        },
        (err) => handleErr(err, OperationType.LIST, itiPath)
      )
    );

    const qrPath = `${rootPath}/qrAccounts`;
    subUnsubs.push(
      onSnapshot(
        query(collection(db, qrPath), limit(30)),
        (snap) => {
          const list: QrAccount[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              label: String(raw.label || ''),
              accountName: String(raw.accountName || ''),
              bankCode: String(raw.bankCode || ''),
              bankName: String(raw.bankName || ''),
              accountNumber: String(raw.accountNumber || ''),
              defaultAmount: typeof raw.defaultAmount === 'number' ? raw.defaultAmount : undefined,
              transferNote: String(raw.transferNote || ''),
              customImage: typeof raw.customImage === 'string' ? raw.customImage : undefined,
              mode: raw.mode === 'upload' ? 'upload' : 'vietqr',
              isDefault: Boolean(raw.isDefault),
              isActive: raw.isActive !== false,
            };
          });
          callbacks.onQrAccounts(list);
        },
        (err) => handleErr(err, OperationType.LIST, qrPath)
      )
    );

    const logPath = `${rootPath}/logs`;
    subUnsubs.push(
      onSnapshot(
        query(collection(db, logPath), orderBy('timestamp', 'desc'), limit(100)),
        (snap) => {
          const list: AuditLog[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              timestamp: String(raw.timestamp || ''),
              action: raw.action || 'edit',
              entity: raw.entity || 'system',
              summary: String(raw.summary || ''),
            };
          });
          callbacks.onLogs(list);
        },
        (err) => handleErr(err, OperationType.LIST, logPath)
      )
    );
  };

  const rootUnsub = onSnapshot(
    doc(db, 'trips', tripId),
    (snap) => {
      if (!snap.exists()) {
        detachSubs();
        callbacks.onTripRootExists(false);
        return;
      }
      const raw = snap.data();
      callbacks.onTripRootExists(true);
      callbacks.onSettings({
        tripName: String(raw.tripName || 'Kế Hoạch Du Lịch Chung'),
        startDate: String(raw.startDate || ''),
        endDate: String(raw.endDate || ''),
        location: String(raw.location || ''),
        adultWeight: Number.isFinite(Number(raw.adultWeight)) ? Number(raw.adultWeight) : 1,
        childWeight: Number.isFinite(Number(raw.childWeight)) ? Number(raw.childWeight) : 0.25,
      });
      attachSubs();
    },
    (err) => handleErr(err, OperationType.GET, rootPath)
  );

  return () => {
    rootUnsub();
    detachSubs();
  };
}

// ==================== WRITE HELPERS (ADMIN ONLY) ====================
export async function saveTripSettingsCloud(
  settings: TripSettings,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'trips', tripId), serializeTripSettings(settings));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveFamilyCloud(
  family: Family,
  settlement: SettlementStatus | undefined,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(family.id);
  const path = `trips/${tripId}/families/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `trips/${tripId}/families`, id), serializeFamily(family, settlement));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFamilyCascadeCloud(
  familyId: string,
  relatedAdvanceIds: string[],
  relatedExpenseIds: string[],
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(familyId);
  const path = `trips/${tripId}/families/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, `trips/${tripId}/families`, id));
    relatedAdvanceIds.forEach((aid) => {
      batch.delete(doc(db, `trips/${tripId}/advances`, safeId(aid)));
    });
    relatedExpenseIds.forEach((eid) => {
      batch.delete(doc(db, `trips/${tripId}/expenses`, safeId(eid)));
    });
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAdvanceCloud(
  advance: Advance,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(advance.id);
  const path = `trips/${tripId}/advances/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `trips/${tripId}/advances`, id), serializeAdvance(advance));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdvanceCloud(
  advanceId: string,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(advanceId);
  const path = `trips/${tripId}/advances/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, `trips/${tripId}/advances`, id));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveExpenseCloud(
  expense: Expense,
  extraAdvance?: Advance,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(expense.id);
  const path = `trips/${tripId}/expenses/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `trips/${tripId}/expenses`, id), serializeExpense(expense));
    if (extraAdvance) {
      batch.set(
        doc(db, `trips/${tripId}/advances`, safeId(extraAdvance.id)),
        serializeAdvance(extraAdvance)
      );
    }
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpenseCloud(
  expenseId: string,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(expenseId);
  const path = `trips/${tripId}/expenses/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, `trips/${tripId}/expenses`, id));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveItineraryItemCloud(
  item: ItineraryItem,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(item.id);
  const path = `trips/${tripId}/itinerary/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `trips/${tripId}/itinerary`, id), serializeItineraryItem(item));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteItineraryItemCloud(
  itemId: string,
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const id = safeId(itemId);
  const path = `trips/${tripId}/itinerary/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, `trips/${tripId}/itinerary`, id));
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncQrAccountsCloud(
  nextAccounts: QrAccount[],
  removedIds: string[],
  log?: AuditLog,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const path = `trips/${tripId}/qrAccounts`;
  try {
    const batch = writeBatch(db);
    removedIds.forEach((rid) => {
      batch.delete(doc(db, path, safeId(rid)));
    });
    nextAccounts.forEach((qr) => {
      batch.set(doc(db, path, safeId(qr.id)), serializeQrAccount(qr));
    });
    if (log) {
      batch.set(doc(db, `trips/${tripId}/logs`, safeId(log.id)), serializeLog(log));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function replaceFullTripCloud(
  nextState: AppState,
  replaceExistingSubcollections: boolean,
  tripId = DEFAULT_TRIP_ID
): Promise<void> {
  const rootPath = `trips/${tripId}`;
  try {
    if (replaceExistingSubcollections) {
      const subNames = ['families', 'advances', 'expenses', 'itinerary', 'qrAccounts', 'logs'];
      for (const name of subNames) {
        const snap = await getDocs(collection(db, `${rootPath}/${name}`));
        if (!snap.empty) {
          const delBatch = writeBatch(db);
          snap.docs.forEach((d) => delBatch.delete(d.ref));
          await delBatch.commit();
        }
      }
    }

    await setDoc(doc(db, 'trips', tripId), serializeTripSettings(nextState.settings));

    const allWrites: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];
    nextState.families.forEach((f) =>
      allWrites.push({
        col: 'families',
        id: safeId(f.id),
        data: serializeFamily(f, nextState.settlements?.[f.id]),
      })
    );
    nextState.advances.forEach((a) =>
      allWrites.push({ col: 'advances', id: safeId(a.id), data: serializeAdvance(a) })
    );
    nextState.expenses.forEach((e) =>
      allWrites.push({ col: 'expenses', id: safeId(e.id), data: serializeExpense(e) })
    );
    nextState.itinerary.forEach((it) =>
      allWrites.push({ col: 'itinerary', id: safeId(it.id), data: serializeItineraryItem(it) })
    );
    nextState.qrAccounts.forEach((q) =>
      allWrites.push({ col: 'qrAccounts', id: safeId(q.id), data: serializeQrAccount(q) })
    );
    nextState.logs.slice(0, 60).forEach((l) =>
      allWrites.push({ col: 'logs', id: safeId(l.id), data: serializeLog(l) })
    );

    for (let i = 0; i < allWrites.length; i += 350) {
      const chunk = writeBatch(db);
      allWrites.slice(i, i + 350).forEach((w) => {
        chunk.set(doc(db, `${rootPath}/${w.col}`, w.id), w.data);
      });
      await chunk.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, rootPath);
  }
}
