import { Transaction, WeeklyAudit } from '../types/finance';

export function getLocalDateTimeString(dateObj: Date = new Date()): string {
  const offset = dateObj.getTimezoneOffset() * 60000;
  return new Date(dateObj.getTime() - offset).toISOString().slice(0, 16);
}

export function getLocalDateString(dateObj: Date = new Date()): string {
  const offset = dateObj.getTimezoneOffset() * 60000;
  return new Date(dateObj.getTime() - offset).toISOString().slice(0, 10);
}

export function formatRupiah(num: number): string {
  const isNegative = num < 0;
  const absVal = Math.abs(Math.round(num));
  const formatted = absVal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (isNegative ? '-Rp ' : 'Rp ') + formatted;
}

export function parseRupiah(str: string | number): number {
  if (!str) return 0;
  return parseInt(str.toString().replace(/[^0-9]/g, ''), 10) || 0;
}

export function formatCurrencyInput(value: string): string {
  const raw = value.replace(/[^0-9]/g, '');
  if (!raw) return '';
  return parseInt(raw, 10).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatDisplayDateTime(dtStr: string): string {
  if (!dtStr) return '-';
  const date = new Date(dtStr);
  if (Number.isNaN(date.getTime())) return '-';
  const datePart = date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart} WIB`;
}

export function formatDisplayDate(dStr: string): string {
  if (!dStr) return '-';
  const date = new Date(`${dStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function generateFinanceCSV(
  transactions: Transaction[],
  audits: WeeklyAudit[]
): string {
  const lines: string[] = [];
  lines.push('LAPORAN TRANSAKSI KEUANGAN HARIAN');
  lines.push(
    'ID,Tanggal & Waktu,Jenis,Kategori,Keterangan,Metode Pembayaran,Nominal (IDR),Status,Sumber,Provider E-Wallet,Referensi Eksternal'
  );

  transactions.forEach((tx) => {
    lines.push(
      [
        tx.id,
        `"${tx.datetime}"`,
        tx.type.toUpperCase(),
        `"${(tx.category || '-').replace(/"/g, '""')}"`,
        `"${tx.desc.replace(/"/g, '""')}"`,
        tx.method,
        tx.amount,
        tx.debtStatus,
        tx.source === 'ewallet-sync' ? 'Sinkron E-Wallet' : 'Input Manual',
        `"${(tx.ewalletProvider || '-').replace(/"/g, '""')}"`,
        `"${(tx.externalRefId || '-').replace(/"/g, '""')}"`,
      ].join(',')
    );
  });

  lines.push('');
  lines.push('LAPORAN OPNAME & AUDIT MINGGUAN');
  lines.push(
    'Periode Mulai,Periode Akhir,Saldo Sistem,Saldo Aktual,Selisih,Status,Sistem Tunai,Aktual Tunai,Sistem Bank,Aktual Bank,Sistem E-Wallet,Aktual E-Wallet,Catatan,Waktu Audit'
  );

  audits.forEach((aud) => {
    const b = aud.channelBreakdown;
    lines.push(
      [
        aud.startDate,
        aud.endDate,
        aud.systemBalance,
        aud.actualBalance,
        aud.variance,
        aud.status,
        b ? b.systemTunai : '',
        b ? b.actualTunai : '',
        b ? b.systemBank : '',
        b ? b.actualBank : '',
        b ? b.systemEwallet : '',
        b ? b.actualEwallet : '',
        `"${aud.notes.replace(/"/g, '""')}"`,
        `"${aud.auditedAt}"`,
      ].join(',')
    );
  });

  return lines.join('\n');
}
