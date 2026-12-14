import { useState } from 'react';
import {
  AlertTriangle,
  Database,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { formatRupiah } from '../utils/formatters';

export type ResetActionType =
  | 'clear-all'
  | 'clear-pendapatan'
  | 'clear-pengeluaran'
  | 'clear-hutang'
  | 'clear-audits'
  | 'restore-demo';

interface ResetDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalIn: number;
  countIn: number;
  totalOut: number;
  countOut: number;
  totalDebt: number;
  countDebt: number;
  countAudits: number;
  onExecuteReset: (action: ResetActionType) => void;
}

export function ResetDataModal({
  isOpen,
  onClose,
  totalIn,
  countIn,
  totalOut,
  countOut,
  totalDebt,
  countDebt,
  countAudits,
  onExecuteReset,
}: ResetDataModalProps) {
  const [pendingAction, setPendingAction] = useState<ResetActionType | null>(
    null
  );

  if (!isOpen) return null;

  const totalTxCount = countIn + countOut + countDebt;

  const actionDetails: Record<
    ResetActionType,
    { title: string; confirmText: string }
  > = {
    'clear-all': {
      title: 'Kosongkan Semua Data (Mulai dari Rp 0)',
      confirmText:
        'Semua catatan pendapatan, pengeluaran, hutang, dan laporan audit mingguan akan dihapus permanen agar semua nominal menjadi Rp 0.',
    },
    'clear-pendapatan': {
      title: 'Hapus Semua Data Pendapatan',
      confirmText: `Sebanyak ${countIn} catatan pendapatan (${formatRupiah(
        totalIn
      )}) akan dihapus dan Total Pendapatan menjadi Rp 0.`,
    },
    'clear-pengeluaran': {
      title: 'Hapus Semua Data Pengeluaran',
      confirmText: `Sebanyak ${countOut} catatan pengeluaran (${formatRupiah(
        totalOut
      )}) akan dihapus dan Total Pengeluaran menjadi Rp 0.`,
    },
    'clear-hutang': {
      title: 'Hapus Semua Data Hutang',
      confirmText: `Sebanyak ${countDebt} catatan hutang akan dihapus dan nominal Hutang menjadi Rp 0.`,
    },
    'clear-audits': {
      title: 'Hapus Semua Riwayat Audit Mingguan',
      confirmText: `Sebanyak ${countAudits} laporan opname & audit mingguan akan dihapus.`,
    },
    'restore-demo': {
      title: 'Isi Ulang Data Contoh (Demo)',
      confirmText:
        'Data saat ini akan diganti dengan data contoh bawaan aplikasi.',
    },
  };

  const handleClose = () => {
    setPendingAction(null);
    onClose();
  };

  const handleConfirmPending = () => {
    if (!pendingAction) return;
    onExecuteReset(pendingAction);
    setPendingAction(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-rose-50 rounded-lg text-rose-600 shrink-0">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="reset-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Reset &amp; Hapus Data
              </h3>
              <p className="text-xs text-slate-500">
                Kosongkan nominal ke Rp 0 atau hapus data tertentu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {pendingAction ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    {actionDetails[pendingAction].title}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {actionDetails[pendingAction].confirmText}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPending}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer"
                >
                  Ya, Hapus &amp; Reset
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={totalTxCount === 0 && countAudits === 0}
                onClick={() => setPendingAction('clear-all')}
                className="w-full p-4 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-50 disabled:opacity-50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-rose-800">
                    Kosongkan Semua Data (Mulai dari Rp 0)
                  </p>
                  <p className="text-xs text-rose-700/80 mt-0.5">
                    Hapus seluruh pendapatan, pengeluaran, hutang, dan audit agar Anda bisa input data baru dari nol.
                  </p>
                </div>
                <Trash2 className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
              </button>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">
                  Hapus &amp; Reset per Kategori
                </p>

                <button
                  type="button"
                  disabled={countIn === 0}
                  onClick={() => setPendingAction('clear-pendapatan')}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900">
                      Hapus Semua Pendapatan
                    </p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      {countIn} transaksi · {formatRupiah(totalIn)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-rose-600 whitespace-nowrap shrink-0">
                    Reset Rp 0
                  </span>
                </button>

                <button
                  type="button"
                  disabled={countOut === 0}
                  onClick={() => setPendingAction('clear-pengeluaran')}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900">
                      Hapus Semua Pengeluaran
                    </p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      {countOut} transaksi · {formatRupiah(totalOut)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-rose-600 whitespace-nowrap shrink-0">
                    Reset Rp 0
                  </span>
                </button>

                <button
                  type="button"
                  disabled={countDebt === 0}
                  onClick={() => setPendingAction('clear-hutang')}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900">
                      Hapus Semua Hutang
                    </p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      {countDebt} catatan · Belum Lunas {formatRupiah(totalDebt)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-rose-600 whitespace-nowrap shrink-0">
                    Reset Rp 0
                  </span>
                </button>

                <button
                  type="button"
                  disabled={countAudits === 0}
                  onClick={() => setPendingAction('clear-audits')}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900">
                      Hapus Riwayat Audit Mingguan
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {countAudits} laporan tersimpan
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-rose-600 whitespace-nowrap shrink-0">
                    Kosongkan
                  </span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPendingAction('restore-demo')}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <span className="text-xs font-semibold text-slate-700">
                      Isi Ulang Data Contoh (Demo)
                    </span>
                  </div>
                  <span className="text-xs font-medium text-blue-600">
                    Pulihkan Demo
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
