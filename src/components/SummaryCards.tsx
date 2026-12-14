import {
  Banknote,
  Building2,
  FileWarning,
  Landmark,
  RefreshCw,
  Smartphone,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatRupiah } from '../utils/formatters';

interface SummaryCardsProps {
  saldoKas: number;
  totalIn: number;
  totalOut: number;
  totalDebtUnpaid: number;
  countIn: number;
  countOut: number;
  countDebt: number;
  tunaiBalance: number;
  bankBalance: number;
  ewalletBalance: number;
  ewalletSyncCount: number;
  autoSyncEnabled: boolean;
  onOpenEWalletSync: () => void;
}

export function SummaryCards({
  saldoKas,
  totalIn,
  totalOut,
  totalDebtUnpaid,
  countIn,
  countOut,
  countDebt,
  tunaiBalance,
  bankBalance,
  ewalletBalance,
  ewalletSyncCount,
  autoSyncEnabled,
  onOpenEWalletSync,
}: SummaryCardsProps) {
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">Total Saldo Kas</p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5 font-mono-tabular tracking-tight truncate">
              {formatRupiah(saldoKas)}
            </h2>
            <p className="text-xs text-slate-500 mt-2">Pendapatan - Pengeluaran</p>
          </div>
          <div className="p-2.5 bg-blue-50 rounded-lg shrink-0 text-blue-600">
            <Landmark className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">Total Pendapatan</p>
            <h2 className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1.5 font-mono-tabular tracking-tight truncate">
              {formatRupiah(totalIn)}
            </h2>
            <p className="text-xs text-slate-500 mt-2 tabular-nums">
              {countIn} transaksi masuk
            </p>
          </div>
          <div className="p-2.5 bg-emerald-50 rounded-lg shrink-0 text-emerald-700">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">Total Pengeluaran</p>
            <h2 className="text-xl sm:text-2xl font-bold text-rose-700 mt-1.5 font-mono-tabular tracking-tight truncate">
              {formatRupiah(totalOut)}
            </h2>
            <p className="text-xs text-slate-500 mt-2 tabular-nums">
              {countOut} transaksi keluar
            </p>
          </div>
          <div className="p-2.5 bg-rose-50 rounded-lg shrink-0 text-rose-700">
            <TrendingDown className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">Hutang Belum Lunas</p>
            <h2 className="text-xl sm:text-2xl font-bold text-amber-700 mt-1.5 font-mono-tabular tracking-tight truncate">
              {formatRupiah(totalDebtUnpaid)}
            </h2>
            <p className="text-xs text-slate-500 mt-2 tabular-nums">
              {countDebt} catatan aktif
            </p>
          </div>
          <div className="p-2.5 bg-amber-50 rounded-lg shrink-0 text-amber-700">
            <FileWarning className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Rincian Saldo per Akun / Kanal Pembayaran */}
      <div className="bg-white rounded-xl border border-slate-200 px-5 py-3.5 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 gap-3 md:gap-0">
        <div className="flex items-center justify-between md:pr-5">
          <div className="flex items-center gap-2.5">
            <Banknote className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-slate-500">Tunai (Kas Fisik)</p>
              <p className="text-sm font-bold text-slate-900 font-mono-tabular">
                {formatRupiah(tunaiBalance)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 md:pt-0 md:px-5">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-slate-500">Rekening Bank</p>
              <p className="text-sm font-bold text-slate-900 font-mono-tabular">
                {formatRupiah(bankBalance)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 md:pt-0 md:pl-5 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Smartphone className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">
                E-Wallet · {ewalletSyncCount} mutasi tersinkron
              </p>
              <p className="text-sm font-bold text-slate-900 font-mono-tabular">
                {formatRupiah(ewalletBalance)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenEWalletSync}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${autoSyncEnabled ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Sinkron E-Wallet</span>
          </button>
        </div>
      </div>
    </section>
  );
}
