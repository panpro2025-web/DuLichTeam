import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrAccount } from '../types';
import { buildVietQrUrl, formatVND } from '../utils/calculations';

interface QrCodeDisplayProps {
  account: QrAccount;
  overrideAmount?: number;
  overrideNote?: string;
  sizeClass?: string;
}

export function QrCodeDisplay({
  account,
  overrideAmount,
  overrideNote,
  sizeClass = 'w-64 h-64 sm:w-72 sm:h-72',
}: QrCodeDisplayProps) {
  const [vietQrFailed, setVietQrFailed] = useState(false);
  const [localQrUrl, setLocalQrUrl] = useState<string>('');

  const effectiveAmount =
    overrideAmount !== undefined && overrideAmount > 0
      ? overrideAmount
      : account.defaultAmount;
  const effectiveNote =
    overrideNote !== undefined && overrideNote.trim() !== ''
      ? overrideNote.trim()
      : account.transferNote;

  const vietQrSrc =
    account.mode === 'vietqr' && account.bankCode && account.accountNumber
      ? buildVietQrUrl({
          bankCode: account.bankCode,
          accountNumber: account.accountNumber,
          accountName: account.accountName,
          amount: effectiveAmount,
          note: effectiveNote,
        })
      : '';

  useEffect(() => {
    setVietQrFailed(false);
  }, [vietQrSrc, account.id, account.mode]);

  useEffect(() => {
    let active = true;
    const payload = [
      `NGAN HANG: ${account.bankName || account.bankCode}`,
      `STK: ${account.accountNumber}`,
      `CHU TK: ${account.accountName}`,
      effectiveAmount ? `SO TIEN: ${formatVND(effectiveAmount)}` : '',
      effectiveNote ? `NOI DUNG: ${effectiveNote}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    QRCode.toDataURL(payload || 'KeHoachDuLichChung', {
      width: 420,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setLocalQrUrl(url);
      })
      .catch(() => {
        if (active) setLocalQrUrl('');
      });

    return () => {
      active = false;
    };
  }, [
    account.bankCode,
    account.bankName,
    account.accountNumber,
    account.accountName,
    effectiveAmount,
    effectiveNote,
  ]);

  if (account.mode === 'upload' && account.customImage) {
    const isLarge = sizeClass.includes('64') || sizeClass.includes('72');
    return (
      <div className="bg-white p-2.5 rounded-2xl border border-slate-200 inline-flex items-center justify-center shadow-sm">
        <img
          src={account.customImage}
          alt={`Mã QR ${account.label}`}
          referrerPolicy="no-referrer"
          className={
            isLarge
              ? 'w-72 sm:w-80 max-h-[460px] object-contain rounded-xl'
              : `${sizeClass} object-contain rounded-xl`
          }
        />
      </div>
    );
  }

  return (
    <div className="bg-white p-3 rounded-2xl border border-slate-200 inline-flex flex-col items-center justify-center shadow-sm">
      {vietQrSrc && !vietQrFailed ? (
        <img
          src={vietQrSrc}
          alt={`Mã VietQR ${account.bankName} - ${account.accountNumber}`}
          referrerPolicy="no-referrer"
          onError={() => setVietQrFailed(true)}
          className={`${sizeClass} object-contain rounded-xl`}
        />
      ) : localQrUrl ? (
        <div className="flex flex-col items-center">
          <img
            src={localQrUrl}
            alt={`Mã QR thông tin chuyển khoản ${account.accountName}`}
            className={`${sizeClass} object-contain rounded-xl`}
          />
          <span className="text-[11px] text-slate-500 mt-1.5">
            Mã QR nội bộ (hiển thị khi ngoại tuyến)
          </span>
        </div>
      ) : (
        <div
          className={`${sizeClass} flex items-center justify-center rounded-xl bg-slate-100 text-slate-500 text-sm px-4 text-center`}
        >
          Đang tạo mã QR...
        </div>
      )}
    </div>
  );
}
