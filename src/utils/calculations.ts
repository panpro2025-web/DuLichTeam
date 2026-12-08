import {
  AppState,
  ExpenseCategory,
  FamilyCalculation,
  SettlementTransfer,
  TripSummary,
} from '../types';
import { CATEGORY_MAP, FUND_PAYER_ID, FUND_PAYER_LABEL } from '../constants';

/** Định dạng tiền VNĐ có dấu chấm phân cách hàng nghìn (vd: 1.250.000đ) */
export function formatVND(amount: number, showSign = false): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (rounded < 0) return `-${absFormatted}đ`;
  if (showSign && rounded > 0) return `+${absFormatted}đ`;
  return `${absFormatted}đ`;
}

/** Định dạng số đầu người gọn đẹp (vd: 2.5, 2.25, 2) */
export function formatHeadcount(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toString();
}

/** Định dạng ngày giờ tiếng Việt dễ đọc */
export function formatDateTime(isoLocal: string): string {
  if (!isoLocal) return '';
  const d = new Date(isoLocal);
  if (Number.isNaN(d.getTime())) return isoLocal;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${mins} · ${day}/${month}`;
}

export function formatDateOnly(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getNowLocalInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${h}:${min}`;
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/^gia\s*[đd][iịìỉĩ]nh\s*/i, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'GD';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function getSignedAdvanceAmount(advance: { amount: number; type?: 'advance' | 'withdraw' }): number {
  return advance.type === 'withdraw' ? -Math.abs(advance.amount) : Math.abs(advance.amount);
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const STOP_TYPE_ORDER: Record<string, number> = { start: 0, stop: 1, end: 2 };

/** Sắp xếp các chặng lộ trình theo thời gian tăng dần (ngày + giờ), ưu tiên Bắt đầu → Điểm dừng → Kết thúc khi trùng giờ */
export function compareItineraryItems(
  a: { startTime: string; endTime?: string; stopType: string },
  b: { startTime: string; endTime?: string; stopType: string }
): number {
  const ta = Date.parse(a.startTime);
  const tb = Date.parse(b.startTime);
  if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
    return ta - tb;
  }
  const strDiff = (a.startTime || '').localeCompare(b.startTime || '');
  if (strDiff !== 0) return strDiff;

  const orderDiff = (STOP_TYPE_ORDER[a.stopType] ?? 1) - (STOP_TYPE_ORDER[b.stopType] ?? 1);
  if (orderDiff !== 0) return orderDiff;

  const ea = a.endTime ? Date.parse(a.endTime) : Number.NaN;
  const eb = b.endTime ? Date.parse(b.endTime) : Number.NaN;
  if (Number.isFinite(ea) && Number.isFinite(eb) && ea !== eb) {
    return ea - eb;
  }
  return (a.endTime || '').localeCompare(b.endTime || '');
}

/** Tính toán toàn bộ số liệu chuyến đi theo đúng công thức yêu cầu */
export function calculateSummary(state: AppState): TripSummary {
  const { families, advances, expenses, settings } = state;
  const adultWeight = Number.isFinite(settings.adultWeight) ? settings.adultWeight : 1;
  const childWeight = Number.isFinite(settings.childWeight) ? settings.childWeight : 0.25;

  const totalAdvances = advances.reduce((sum, a) => sum + getSignedAdvanceAmount(a), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.quantity * e.unitPrice, 0);
  const remainingFund = totalAdvances - totalExpenses;
  const isOverBudget = remainingFund < 0;

  let totalAdults = 0;
  let totalChildren = 0;
  let totalHeadcount = 0;
  let totalRooms = 0;

  families.forEach((f) => {
    totalAdults += f.adults;
    totalChildren += f.children;
    totalHeadcount += f.adults * adultWeight + f.children * childWeight;
    if (f.hasRoom) {
      totalRooms += Math.max(1, f.rooms ?? 1);
    }
  });

  const categoryTotals: Record<ExpenseCategory, number> = {
    food: 0,
    fuel: 0,
    lodging: 0,
    tickets: 0,
    other: 0,
  };

  expenses.forEach((e) => {
    const lineTotal = e.quantity * e.unitPrice;
    categoryTotals[e.category] = (categoryTotals[e.category] || 0) + lineTotal;
  });

  const lodgingExpenses = categoryTotals.lodging;
  const generalExpenses = totalExpenses - lodgingExpenses;
  const costPerHead = totalHeadcount > 0 ? generalExpenses / totalHeadcount : 0;
  const costPerRoom = totalRooms > 0 ? lodgingExpenses / totalRooms : 0;

  const familyStats: FamilyCalculation[] = families.map((family) => {
    const headcount = family.adults * adultWeight + family.children * childWeight;
    const rooms = family.hasRoom ? Math.max(1, family.rooms ?? 1) : 0;
    const famAdvances = advances
      .filter((a) => a.familyId === family.id)
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
    const famExpenses = expenses
      .filter((e) => e.familyId === family.id)
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));

    const totalAdvanced = famAdvances.reduce((sum, a) => sum + getSignedAdvanceAmount(a), 0);
    const totalPurchased = famExpenses.reduce((sum, e) => sum + e.quantity * e.unitPrice, 0);
    const generalShare = costPerHead * headcount;
    const lodgingShare = rooms > 0 && totalRooms > 0 ? costPerRoom * rooms : 0;
    const fairShare = generalShare + lodgingShare;
    // Dương = cần đóng thêm, Âm = được hoàn lại
    const netBalance = fairShare - totalAdvanced;

    return {
      family,
      headcount,
      rooms,
      totalAdvanced,
      totalPurchased,
      generalShare,
      lodgingShare,
      fairShare,
      netBalance,
      expenses: famExpenses,
      advances: famAdvances,
    };
  });

  // Nếu có tiền lưu trú nhưng chưa tick gia đình nào có phòng, không phân bổ phần đó vào gợi ý chuyển khoản
  const effectiveRemainingFund =
    lodgingExpenses > 0 && totalRooms === 0 ? remainingFund + lodgingExpenses : remainingFund;
  const transfers = calculateOptimalTransfers(familyStats, effectiveRemainingFund);

  return {
    totalAdvances,
    totalExpenses,
    generalExpenses,
    lodgingExpenses,
    remainingFund,
    isOverBudget,
    totalAdults,
    totalChildren,
    totalHeadcount,
    totalRooms,
    costPerHead,
    costPerRoom,
    familyStats,
    categoryTotals,
    transfers,
  };
}

/**
 * Thuật toán greedy tối ưu số giao dịch chuyển khoản ít nhất.
 * Gộp cả "Quỹ chung" (tiền ứng còn dư hoặc phần chi vượt) để tổng cân bằng tuyệt đối về 0đ.
 */
export function calculateOptimalTransfers(
  familyStats: FamilyCalculation[],
  remainingFund: number
): SettlementTransfer[] {
  const THRESHOLD = 500; // Bỏ qua sai số làm tròn dưới 500đ

  interface Node {
    name: string;
    color: string;
    amount: number; // positive
    isFund?: boolean;
  }

  const payers: Node[] = []; // Cần chi/chuyển tiền đi
  const receivers: Node[] = []; // Được nhận/hoàn tiền về

  familyStats.forEach((fs) => {
    const rounded = Math.round(fs.netBalance);
    if (rounded > THRESHOLD) {
      payers.push({ name: fs.family.name, color: fs.family.color, amount: rounded });
    } else if (rounded < -THRESHOLD) {
      receivers.push({ name: fs.family.name, color: fs.family.color, amount: Math.abs(rounded) });
    }
  });

  const roundedFund = Math.round(remainingFund);
  if (roundedFund > THRESHOLD) {
    // Quỹ chung đang còn dư tiền mặt/tài khoản → quỹ hoàn lại cho các gia đình
    payers.push({ name: 'Quỹ chung còn dư', color: '#0E7C86', amount: roundedFund, isFund: true });
  } else if (roundedFund < -THRESHOLD) {
    // Đã chi vượt quỹ chung → các gia đình đóng bù vào quỹ chung
    receivers.push({
      name: 'Bù phần chi vượt quỹ',
      color: '#DC2626',
      amount: Math.abs(roundedFund),
      isFund: true,
    });
  }

  // Sắp xếp ưu tiên khớp người đóng trực tiếp trước, sau đó tới quỹ chung, theo số tiền lớn dần
  payers.sort((a, b) => {
    if (Boolean(a.isFund) !== Boolean(b.isFund)) return a.isFund ? 1 : -1;
    return b.amount - a.amount;
  });
  receivers.sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < payers.length && j < receivers.length) {
    const payer = payers[i];
    const receiver = receivers[j];
    const transferAmount = Math.min(payer.amount, receiver.amount);

    if (transferAmount > THRESHOLD) {
      transfers.push({
        from: payer.name,
        fromColor: payer.color,
        to: receiver.name,
        toColor: receiver.color,
        amount: Math.round(transferAmount),
        isFromFund: payer.isFund,
        isToFund: receiver.isFund,
      });
    }

    payer.amount -= transferAmount;
    receiver.amount -= transferAmount;

    if (payer.amount <= THRESHOLD) i++;
    if (receiver.amount <= THRESHOLD) j++;
  }

  return transfers;
}

/** Tạo văn bản tổng kết đẹp mắt để gửi vào Zalo / Messenger */
export function buildShareText(state: AppState, summary: TripSummary): string {
  const { settings } = state;
  const lines: string[] = [];

  lines.push(`✈️ TỔNG KẾT: ${settings.tripName.toUpperCase()}`);
  if (settings.location || settings.startDate) {
    const dates =
      settings.startDate && settings.endDate
        ? `${formatDateOnly(settings.startDate)} – ${formatDateOnly(settings.endDate)}`
        : formatDateOnly(settings.startDate || settings.endDate);
    lines.push(`📍 ${[settings.location, dates].filter(Boolean).join(' · ')}`);
  }
  lines.push('');
  lines.push('📊 TỔNG QUAN CHUYẾN ĐI');
  lines.push(`• Tổng tiền ứng: ${formatVND(summary.totalAdvances)}`);
  lines.push(`• Tổng chi tiêu: ${formatVND(summary.totalExpenses)}`);
  lines.push(
    `• Tiền còn lại: ${formatVND(summary.remainingFund)}${
      summary.isOverBudget ? ' (Đã chi vượt tiền ứng!)' : ''
    }`
  );
  lines.push(
    `• Tổng đầu người: ${formatHeadcount(summary.totalHeadcount)} (${summary.totalAdults} lớn × ${settings.adultWeight} + ${summary.totalChildren} nhỏ × ${settings.childWeight})`
  );
  lines.push(
    summary.lodgingExpenses > 0
      ? `• Bình quân chi chung / đầu người: ${formatVND(summary.costPerHead)}`
      : `• Bình quân 1 đầu người: ${formatVND(summary.costPerHead)}`
  );
  if (summary.lodgingExpenses > 0) {
    lines.push(
      summary.totalRooms > 0
        ? `• Tiền lưu trú: ${formatVND(summary.lodgingExpenses)} (${summary.totalRooms} phòng · ${formatVND(summary.costPerRoom)}/phòng)`
        : `• Tiền lưu trú: ${formatVND(summary.lodgingExpenses)} (chưa chọn gia đình có phòng)`
    );
  }
  lines.push('');
  lines.push('👨‍👩‍👧‍👦 CHI TIẾT TỪNG GIA ĐÌNH');

  summary.familyStats.forEach((fs) => {
    const status =
      Math.round(fs.netBalance) > 500
        ? `Cần đóng thêm ${formatVND(fs.netBalance)}`
        : Math.round(fs.netBalance) < -500
        ? `Được hoàn lại ${formatVND(Math.abs(fs.netBalance))}`
        : 'Đã cân bằng (0đ)';
    const roomTag = fs.rooms > 0 ? ` · ${fs.rooms} phòng` : '';
    lines.push(
      `• ${fs.family.name} (${fs.family.adults}L, ${fs.family.children}N = ${formatHeadcount(fs.headcount)} ĐN${roomTag})`
    );
    const shareDetail =
      summary.lodgingExpenses > 0
        ? `${formatVND(fs.fairShare)} (chung ${formatVND(fs.generalShare)} + phòng ${formatVND(fs.lodgingShare)})`
        : formatVND(fs.fairShare);
    lines.push(
      `  Ứng: ${formatVND(fs.totalAdvanced)} | Phải chịu: ${shareDetail} → ${status}`
    );
  });

  if (summary.transfers.length > 0) {
    lines.push('');
    lines.push('💸 GỢI Ý CHUYỂN KHOẢN TỐI ƯU');
    summary.transfers.forEach((t, idx) => {
      lines.push(`${idx + 1}. ${t.from} ➔ ${t.to}: ${formatVND(t.amount)}`);
    });
  }

  return lines.join('\n');
}

/** Xuất file CSV có UTF-8 BOM để mở bằng Excel không lỗi tiếng Việt */
export function exportToCSV(state: AppState, summary: TripSummary): void {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows: string[] = [];

  rows.push([esc('KẾ HOẠCH DU LỊCH CHUNG'), esc(state.settings.tripName)].join(','));
  rows.push([esc('Địa điểm'), esc(state.settings.location)].join(','));
  rows.push([
    esc('Thời gian'),
    esc(`${formatDateOnly(state.settings.startDate)} - ${formatDateOnly(state.settings.endDate)}`),
  ].join(','));
  rows.push([
    esc('Hệ số đầu người'),
    esc(`Người lớn: ${state.settings.adultWeight} | Trẻ nhỏ: ${state.settings.childWeight}`),
  ].join(','));
  rows.push('');

  rows.push(esc('TỔNG QUAN'));
  rows.push([esc('Tổng tiền ứng'), Math.round(summary.totalAdvances)].join(','));
  rows.push([esc('Tổng chi tiêu'), Math.round(summary.totalExpenses)].join(','));
  rows.push([esc('Còn lại'), Math.round(summary.remainingFund)].join(','));
  rows.push([esc('Tổng đầu người'), formatHeadcount(summary.totalHeadcount)].join(','));
  rows.push([esc('Tổng chi lưu trú'), Math.round(summary.lodgingExpenses)].join(','));
  rows.push([esc('Tổng số phòng'), summary.totalRooms].join(','));
  rows.push([esc('Chi phí / đầu người (không gồm lưu trú)'), Math.round(summary.costPerHead)].join(','));
  rows.push([esc('Chi phí lưu trú / phòng'), Math.round(summary.costPerRoom)].join(','));
  rows.push('');

  rows.push(esc('TỔNG KẾT THEO GIA ĐÌNH'));
  rows.push(
    [
      'Gia đình',
      'Người lớn',
      'Trẻ nhỏ',
      'Đầu người',
      'Số phòng',
      'Đã ứng (VNĐ)',
      'Đã chi hộ (VNĐ)',
      'Chi chung (VNĐ)',
      'Lưu trú (VNĐ)',
      'Tổng phải chịu (VNĐ)',
      'Thanh toán lại (VNĐ)',
      'Trạng thái',
    ]
      .map(esc)
      .join(',')
  );
  summary.familyStats.forEach((fs) => {
    const status =
      Math.round(fs.netBalance) > 500
        ? 'Cần đóng thêm'
        : Math.round(fs.netBalance) < -500
        ? 'Được hoàn lại'
        : 'Đã cân bằng';
    rows.push(
      [
        esc(fs.family.name),
        fs.family.adults,
        fs.family.children,
        formatHeadcount(fs.headcount),
        fs.rooms,
        Math.round(fs.totalAdvanced),
        Math.round(fs.totalPurchased),
        Math.round(fs.generalShare),
        Math.round(fs.lodgingShare),
        Math.round(fs.fairShare),
        Math.round(fs.netBalance),
        esc(status),
      ].join(',')
    );
  });
  rows.push('');

  rows.push(esc('CHI TIẾT KHOẢN CHI'));
  rows.push(
    ['Ngày giờ', 'Nội dung', 'Danh mục', 'Gia đình chi', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Ghi chú']
      .map(esc)
      .join(',')
  );
  const famName = (id: string) =>
    id === FUND_PAYER_ID
      ? FUND_PAYER_LABEL
      : state.families.find((f) => f.id === id)?.name || 'Không rõ';
  state.expenses.forEach((e) => {
    rows.push(
      [
        esc(formatDateTime(e.dateTime)),
        esc(e.title),
        esc(CATEGORY_MAP[e.category]?.label || 'Khác'),
        esc(famName(e.familyId)),
        e.quantity,
        e.unitPrice,
        e.quantity * e.unitPrice,
        esc(e.note),
      ].join(',')
    );
  });
  rows.push('');

  rows.push(esc('CHI TIẾT KHOẢN ỨNG / TRÍCH QUỸ'));
  rows.push(['Ngày giờ', 'Loại', 'Gia đình', 'Số tiền', 'Ghi chú'].map(esc).join(','));
  state.advances.forEach((a) => {
    const isWithdraw = a.type === 'withdraw';
    rows.push(
      [
        esc(formatDateTime(a.dateTime)),
        esc(isWithdraw ? 'Trích từ quỹ' : 'Ứng vào quỹ'),
        esc(famName(a.familyId)),
        getSignedAdvanceAmount(a),
        esc(a.note),
      ].join(',')
    );
  });

  const bom = '\uFEFF';
  const blob = new Blob([bom + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = state.settings.tripName
    .toLowerCase()
    .replace(/[^a-z0-9\u00C0-\u1EF9]+/gi, '-')
    .replace(/^-|-$/g, '');
  link.href = url;
  link.download = `tong-ket-${safeName || 'du-lich'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Xuất ảnh PNG tổng kết sắc nét để gửi nhanh qua Zalo/Messenger */
export function exportSummaryImage(state: AppState, summary: TripSummary): void {
  const width = 960;
  const rowHeight = 68;
  const transferHeight = summary.transfers.length > 0 ? 70 + summary.transfers.length * 46 : 0;
  const height = 430 + Math.max(1, summary.familyStats.length) * rowHeight + transferHeight + 60;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#F4F7F8';
  ctx.fillRect(0, 0, width, height);

  // Header band
  ctx.fillStyle = '#0E7C86';
  ctx.fillRect(0, 0, width, 165);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Be Vietnam Pro", sans-serif';
  ctx.fillText(state.settings.tripName.slice(0, 48), 48, 72);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  const sub = [
    state.settings.location,
    state.settings.startDate
      ? `${formatDateOnly(state.settings.startDate)} – ${formatDateOnly(state.settings.endDate)}`
      : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  ctx.fillText(sub || 'Bảng tổng kết chi tiêu chuyến đi', 48, 108);
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  const roomHeaderInfo =
    summary.lodgingExpenses > 0
      ? `  |  Lưu trú: ${summary.totalRooms} phòng (${formatVND(summary.costPerRoom)}/phòng)`
      : '';
  ctx.fillText(
    `Hệ số: Người lớn × ${state.settings.adultWeight}  |  Trẻ nhỏ × ${state.settings.childWeight}  |  Tổng: ${formatHeadcount(summary.totalHeadcount)} đầu người${roomHeaderInfo}`,
    48,
    138
  );

  // 4 KPI Cards
  const kpis = [
    { label: 'Tổng tiền ứng', val: formatVND(summary.totalAdvances), color: '#0E7C86' },
    { label: 'Tổng chi tiêu', val: formatVND(summary.totalExpenses), color: '#0F172A' },
    {
      label: summary.isOverBudget ? 'Còn lại (Vượt quỹ)' : 'Tiền còn lại',
      val: formatVND(summary.remainingFund),
      color: summary.isOverBudget ? '#DC2626' : '#059669',
    },
    { label: 'Chi phí / đầu người', val: formatVND(summary.costPerHead), color: '#EA580C' },
  ];

  const cardW = (width - 96 - 48) / 4;
  kpis.forEach((k, idx) => {
    const x = 48 + idx * (cardW + 16);
    const y = 195;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, x, y, cardW, 100, 16);
    ctx.fill();
    ctx.strokeStyle = '#E2E8EE';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.label, x + 18, y + 36);

    ctx.fillStyle = k.color;
    ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
    ctx.fillText(k.val, x + 18, y + 74);
  });

  // Family table card
  let cursorY = 328;
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Chi tiết từng gia đình', 48, cursorY);
  cursorY += 22;

  const tableH = 44 + Math.max(1, summary.familyStats.length) * rowHeight;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 48, cursorY, width - 96, tableH, 16);
  ctx.fill();
  ctx.strokeStyle = '#E2E8EE';
  ctx.stroke();

  // Table header
  ctx.fillStyle = '#64748B';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Gia đình', 72, cursorY + 28);
  ctx.fillText('Đầu người', 340, cursorY + 28);
  ctx.fillText('Đã ứng', 460, cursorY + 28);
  ctx.fillText('Phải chịu', 610, cursorY + 28);
  ctx.fillText('Thanh toán lại', 760, cursorY + 28);

  cursorY += 44;
  summary.familyStats.forEach((fs) => {
    ctx.strokeStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.moveTo(48, cursorY);
    ctx.lineTo(width - 48, cursorY);
    ctx.stroke();

    ctx.fillStyle = fs.family.color;
    ctx.beginPath();
    ctx.arc(82, cursorY + 34, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fs.family.avatarText.slice(0, 2), 82, cursorY + 38);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(fs.family.name.slice(0, 22), 108, cursorY + 31);
    ctx.fillStyle = '#64748B';
    ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${fs.family.adults} lớn · ${fs.family.children} nhỏ${fs.rooms > 0 ? ` · ${fs.rooms} phòng` : ''}`,
      108,
      cursorY + 51
    );

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(formatHeadcount(fs.headcount), 340, cursorY + 39);
    ctx.fillText(formatVND(fs.totalAdvanced), 460, cursorY + 39);
    ctx.fillText(formatVND(fs.fairShare), 610, cursorY + 39);

    const rounded = Math.round(fs.netBalance);
    if (rounded > 500) {
      ctx.fillStyle = '#C2410C';
      ctx.font = '700 15px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`+${formatVND(rounded)}`, 760, cursorY + 32);
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Cần đóng thêm', 760, cursorY + 50);
    } else if (rounded < -500) {
      ctx.fillStyle = '#059669';
      ctx.font = '700 15px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`-${formatVND(Math.abs(rounded))}`, 760, cursorY + 32);
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Được hoàn lại', 760, cursorY + 50);
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('0đ · Cân bằng', 760, cursorY + 39);
    }

    cursorY += rowHeight;
  });

  // Optimal transfers
  if (summary.transfers.length > 0) {
    cursorY += 36;
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Gợi ý chuyển khoản tối ưu', 48, cursorY);
    cursorY += 18;

    summary.transfers.forEach((t, idx) => {
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, 48, cursorY, width - 96, 38, 10);
      ctx.fill();
      ctx.strokeStyle = '#E2E8EE';
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${idx + 1}. ${t.from}  →  ${t.to}`, 68, cursorY + 24);

      ctx.fillStyle = '#0E7C86';
      ctx.font = '700 16px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(formatVND(t.amount), width - 68, cursorY + 24);
      ctx.textAlign = 'left';

      cursorY += 46;
    });
  }

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Kế Hoạch Du Lịch Chung · Xuất lúc ${formatDateTime(getNowLocalInput())}`,
    48,
    height - 24
  );

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = 'tong-ket-du-lich.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Nén ảnh nhẹ để lưu an toàn trong localStorage */
export function compressImageFile(file: File, maxDim = 900, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Lỗi khi tải tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

/** Tạo URL ảnh VietQR chuẩn (kèm fallback QR canvas trong component) */
export function buildVietQrUrl(params: {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amount?: number;
  note?: string;
}): string {
  const cleanAcc = params.accountNumber.replace(/\s+/g, '');
  const base = `https://img.vietqr.io/image/${encodeURIComponent(params.bankCode)}-${encodeURIComponent(cleanAcc)}-compact2.png`;
  const qs = new URLSearchParams();
  if (params.amount && params.amount > 0) {
    qs.set('amount', String(Math.round(params.amount)));
  }
  if (params.note) {
    qs.set('addInfo', params.note.slice(0, 80));
  }
  if (params.accountName) {
    qs.set('accountName', params.accountName);
  }
  const query = qs.toString();
  return query ? `${base}?${query}` : base;
}
