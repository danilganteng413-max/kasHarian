import { Transaction, WeeklyAudit } from '../types/finance';
import { getLocalDateString, getLocalDateTimeString } from '../utils/formatters';

export const STORAGE_KEY_TX = 'kasku_transactions_v1';
export const STORAGE_KEY_AUDIT = 'kasku_audits_v1';
export const STORAGE_KEY_AUTOSYNC = 'kasku_ewallet_autosync_v1';
export const STORAGE_KEY_INITIALIZED = 'kasku_initialized_v1';

export function getDefaultData(): {
  sampleTx: Transaction[];
  sampleAudits: WeeklyAudit[];
} {
  const now = new Date();
  const d1 = new Date(now);
  d1.setDate(now.getDate() - 5);
  const d2 = new Date(now);
  d2.setDate(now.getDate() - 3);
  const d3 = new Date(now);
  d3.setDate(now.getDate() - 2);
  const d4 = new Date(now);
  d4.setDate(now.getDate() - 1);
  const due = new Date(now);
  due.setDate(now.getDate() + 5);

  const sampleTx: Transaction[] = [
    {
      id: 'tx-101',
      type: 'pendapatan',
      amount: 3500000,
      category: 'Penjualan',
      desc: 'Modal Awal & Pemasukan Penjualan Minggu 1',
      datetime: getLocalDateTimeString(d1),
      method: 'Rekening Bank',
      debtStatus: 'Lunas',
      source: 'manual',
    },
    {
      id: 'tx-102',
      type: 'pengeluaran',
      amount: 850000,
      category: 'Operasional',
      desc: 'Pembelian Perlengkapan & Operasional',
      datetime: getLocalDateTimeString(d2),
      method: 'Tunai',
      debtStatus: 'Lunas',
      source: 'manual',
    },
    {
      id: 'tx-103',
      type: 'hutang',
      amount: 500000,
      category: 'Supplier',
      desc: 'Pinjaman Supplier Bahan Baku (Tempo 7 Hari)',
      datetime: getLocalDateTimeString(d3),
      method: 'Tunai',
      debtStatus: 'Belum Lunas',
      dueDate: getLocalDateString(due),
      source: 'manual',
    },
    {
      id: 'tx-104',
      type: 'pendapatan',
      amount: 1250000,
      category: 'Penjualan',
      desc: 'Pendapatan Jasa & Penjualan Harian',
      datetime: getLocalDateTimeString(d4),
      method: 'E-Wallet',
      debtStatus: 'Lunas',
      source: 'manual',
    },
    {
      id: 'tx-105',
      type: 'pengeluaran',
      amount: 175000,
      category: 'Utilitas',
      desc: 'Biaya Listrik, Internet & Konsumsi Harian',
      datetime: getLocalDateTimeString(now),
      method: 'E-Wallet',
      debtStatus: 'Lunas',
      source: 'manual',
    },
  ];

  const lastWeekStart = new Date(now);
  lastWeekStart.setDate(now.getDate() - 14);
  const lastWeekEnd = new Date(now);
  lastWeekEnd.setDate(now.getDate() - 8);

  const sampleAudits: WeeklyAudit[] = [
    {
      id: 'aud-01',
      startDate: getLocalDateString(lastWeekStart),
      endDate: getLocalDateString(lastWeekEnd),
      systemBalance: 2500000,
      actualBalance: 2500000,
      variance: 0,
      status: 'Sesuai',
      notes: 'Audit mingguan rutin: Saldo kas tunai & rekening bank cocok 100%.',
      auditedAt: getLocalDateTimeString(lastWeekEnd),
      channelBreakdown: {
        systemTunai: 500000,
        systemBank: 1500000,
        systemEwallet: 500000,
        actualTunai: 500000,
        actualBank: 1500000,
        actualEwallet: 500000,
      },
    },
  ];

  return { sampleTx, sampleAudits };
}
