import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarCheck,
  CheckCircle,
  CheckCircle2,
  ClipboardList,
  PlusCircle,
  Table,
  Trash2,
  X,
} from 'lucide-react';
import { AuditStatus, Transaction, WeeklyAudit } from '../types/finance';
import {
  formatCurrencyInput,
  formatDisplayDate,
  formatDisplayDateTime,
  formatRupiah,
  getLocalDateString,
  getLocalDateTimeString,
  parseRupiah,
} from '../utils/formatters';

interface AuditSectionProps {
  transactions: Transaction[];
  audits: WeeklyAudit[];
  onAddAudit: (audit: WeeklyAudit) => void;
  onDeleteAudit: (id: string) => void;
}

export function AuditSection({
  transactions,
  audits,
  onAddAudit,
  onDeleteAudit,
}: AuditSectionProps) {
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return getLocalDateString(d);
  });
  const [endDate, setEndDate] = useState<string>(() => getLocalDateString());

  const [actualTunaiInput, setActualTunaiInput] = useState<string>('');
  const [actualBankInput, setActualBankInput] = useState<string>('');
  const [actualEwalletInput, setActualEwalletInput] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const {
    weekIn,
    weekOut,
    weekNet,
    systemTotalAsOfEnd,
    systemTunai,
    systemBank,
    systemEwallet,
  } = useMemo(() => {
    let inSum = 0;
    let outSum = 0;
    let tunai = 0;
    let bank = 0;
    let ewallet = 0;

    const startMs = startDate
      ? new Date(`${startDate}T00:00:00`).getTime()
      : Number.NEGATIVE_INFINITY;
    const endMs = endDate
      ? new Date(`${endDate}T23:59:59`).getTime()
      : Number.POSITIVE_INFINITY;

    transactions.forEach((tx) => {
      if (tx.type === 'hutang') return;
      const txMs = new Date(tx.datetime).getTime();
      const signed = tx.type === 'pendapatan' ? tx.amount : -tx.amount;

      if (txMs >= startMs && txMs <= endMs) {
        if (tx.type === 'pendapatan') inSum += tx.amount;
        if (tx.type === 'pengeluaran') outSum += tx.amount;
      }

      if (txMs <= endMs) {
        if (tx.method === 'Tunai') tunai += signed;
        else if (tx.method === 'Rekening Bank') bank += signed;
        else if (tx.method === 'E-Wallet') ewallet += signed;
      }
    });

    return {
      weekIn: inSum,
      weekOut: outSum,
      weekNet: inSum - outSum,
      systemTotalAsOfEnd: tunai + bank + ewallet,
      systemTunai: tunai,
      systemBank: bank,
      systemEwallet: ewallet,
    };
  }, [transactions, startDate, endDate]);

  const hasAnyActualInput =
    actualTunaiInput.trim().length > 0 ||
    actualBankInput.trim().length > 0 ||
    actualEwalletInput.trim().length > 0;

  const actualTunai = parseRupiah(actualTunaiInput);
  const actualBank = parseRupiah(actualBankInput);
  const actualEwallet = parseRupiah(actualEwalletInput);
  const actualTotal = actualTunai + actualBank + actualEwallet;

  const variance = actualTotal - systemTotalAsOfEnd;
  const varTunai = actualTunai - systemTunai;
  const varBank = actualBank - systemBank;
  const varEwallet = actualEwallet - systemEwallet;

  const handleMatchEWallet = () => {
    setActualEwalletInput(formatCurrencyInput(Math.max(0, systemEwallet).toString()));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAnyActualInput) return;

    let status: AuditStatus = 'Sesuai';
    if (variance < 0) status = 'Kurang';
    if (variance > 0) status = 'Lebih';

    const newAudit: WeeklyAudit = {
      id: `aud-${Date.now()}`,
      startDate,
      endDate,
      systemBalance: systemTotalAsOfEnd,
      actualBalance: actualTotal,
      variance,
      status,
      notes: notes.trim() || 'Pemeriksaan opname mingguan rutin.',
      auditedAt: getLocalDateTimeString(new Date()),
      channelBreakdown: {
        systemTunai,
        systemBank,
        systemEwallet,
        actualTunai,
        actualBank,
        actualEwallet,
      },
    };

    onAddAudit(newAudit);
    setActualTunaiInput('');
    setActualBankInput('');
    setActualEwalletInput('');
    setNotes('');
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-white rounded-lg border border-blue-200 shrink-0 mt-0.5 text-blue-600">
            <CalendarCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Jadwal Opname &amp; Audit Kas Rutin (1 Minggu Sekali)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Hitung fisik kas Tunai, mutasi Rekening Bank, dan saldo E-Wallet secara terpisah terhadap saldo sistem per tanggal akhir periode.
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
          Siklus · 7 Hari (Mingguan)
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-slate-50/70 p-5 rounded-xl border border-slate-200 h-fit">
          <h4 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Calculator className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>Formulir Opname Mingguan Baru</span>
          </h4>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="audit-start"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tanggal Mulai Minggu
                </label>
                <input
                  id="audit-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="audit-end"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tanggal Akhir Minggu
                </label>
                <input
                  id="audit-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Pendapatan Periode Ini</span>
                <span className="font-semibold font-mono-tabular text-emerald-700">
                  {formatRupiah(weekIn)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Pengeluaran Periode Ini</span>
                <span className="font-semibold font-mono-tabular text-rose-700">
                  {formatRupiah(weekOut)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Arus Kas Netto Periode</span>
                <span className="font-semibold font-mono-tabular text-slate-900">
                  {formatRupiah(weekNet)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                <span className="font-bold text-slate-800">
                  Saldo Sistem s.d. {formatDisplayDate(endDate)}
                </span>
                <span className="text-sm font-bold font-mono-tabular text-blue-600">
                  {formatRupiah(systemTotalAsOfEnd)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-slate-500 font-mono-tabular">
                <div>Tunai: {formatRupiah(systemTunai)}</div>
                <div className="text-center">Bank: {formatRupiah(systemBank)}</div>
                <div className="text-right">E-Wallet: {formatRupiah(systemEwallet)}</div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800">
                  Hitung Saldo Aktual per Akun
                </p>
                {hasAnyActualInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setActualTunaiInput('');
                      setActualBankInput('');
                      setActualEwalletInput('');
                    }}
                    className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                  >
                    Reset Hitungan
                  </button>
                )}
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label
                    htmlFor="audit-actual-tunai"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Kas Tunai Fisik
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono-tabular">
                    Sistem: {formatRupiah(systemTunai)}
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 text-xs font-medium">
                    Rp
                  </span>
                  <input
                    id="audit-actual-tunai"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={actualTunaiInput}
                    onChange={(e) =>
                      setActualTunaiInput(formatCurrencyInput(e.target.value))
                    }
                    className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {actualTunaiInput && (
                    <button
                      type="button"
                      onClick={() => setActualTunaiInput('')}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Reset kas tunai"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label
                    htmlFor="audit-actual-bank"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Saldo Rekening Bank
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono-tabular">
                    Sistem: {formatRupiah(systemBank)}
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 text-xs font-medium">
                    Rp
                  </span>
                  <input
                    id="audit-actual-bank"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={actualBankInput}
                    onChange={(e) =>
                      setActualBankInput(formatCurrencyInput(e.target.value))
                    }
                    className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {actualBankInput && (
                    <button
                      type="button"
                      onClick={() => setActualBankInput('')}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Reset saldo bank"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label
                    htmlFor="audit-actual-ewallet"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Saldo E-Wallet Aktual
                  </label>
                  <button
                    type="button"
                    onClick={handleMatchEWallet}
                    className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                  >
                    Samakan ({formatRupiah(systemEwallet)})
                  </button>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 text-xs font-medium">
                    Rp
                  </span>
                  <input
                    id="audit-actual-ewallet"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={actualEwalletInput}
                    onChange={(e) =>
                      setActualEwalletInput(formatCurrencyInput(e.target.value))
                    }
                    className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {actualEwalletInput && (
                    <button
                      type="button"
                      onClick={() => setActualEwalletInput('')}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Reset saldo e-wallet"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Total Aktual Dihitung</span>
                <span className="font-bold font-mono-tabular text-slate-900">
                  {formatRupiah(actualTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Selisih Total (Aktual - Sistem)
                  </p>
                  <p
                    className={`text-base font-bold font-mono-tabular mt-0.5 ${
                      !hasAnyActualInput
                        ? 'text-slate-800'
                        : variance === 0
                        ? 'text-emerald-700'
                        : variance < 0
                        ? 'text-rose-700'
                        : 'text-blue-700'
                    }`}
                  >
                    {!hasAnyActualInput
                      ? 'Rp 0'
                      : `${variance > 0 ? '+' : ''}${formatRupiah(variance)}`}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    !hasAnyActualInput
                      ? 'text-slate-500'
                      : variance === 0
                      ? 'text-emerald-700'
                      : variance < 0
                      ? 'text-rose-700'
                      : 'text-blue-700'
                  }`}
                >
                  {!hasAnyActualInput
                    ? 'Menunggu Input'
                    : variance === 0
                    ? 'Sesuai (Balance)'
                    : variance < 0
                    ? 'Kurang (Defisit)'
                    : 'Lebih (Surplus)'}
                </span>
              </div>
              {hasAnyActualInput && (
                <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-slate-100 text-[11px] font-mono-tabular text-slate-500">
                  <span className={varTunai !== 0 ? 'text-rose-700 font-semibold' : ''}>
                    Tunai: {varTunai > 0 ? '+' : ''}
                    {formatRupiah(varTunai)}
                  </span>
                  <span
                    className={`text-center ${
                      varBank !== 0 ? 'text-rose-700 font-semibold' : ''
                    }`}
                  >
                    Bank: {varBank > 0 ? '+' : ''}
                    {formatRupiah(varBank)}
                  </span>
                  <span
                    className={`text-right ${
                      varEwallet !== 0 ? 'text-rose-700 font-semibold' : ''
                    }`}
                  >
                    E-W: {varEwallet > 0 ? '+' : ''}
                    {formatRupiah(varEwallet)}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="audit-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Catatan Hasil Audit / Pemeriksaan
              </label>
              <textarea
                id="audit-notes"
                rows={2}
                placeholder="Contoh: Uang tunai laci sesuai, mutasi bank & E-Wallet terverifikasi..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={!hasAnyActualInput}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Laporan Audit Mingguan</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Table className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Tabel Riwayat Opname &amp; Audit (Per 1 Minggu)</span>
            </h4>
            <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {audits.length} Laporan
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Periode Minggu</th>
                    <th className="py-3 px-4 text-right">Saldo Sistem</th>
                    <th className="py-3 px-4 text-right">Saldo Aktual</th>
                    <th className="py-3 px-4 text-right">Selisih</th>
                    <th className="py-3 px-4 text-center">Status Audit</th>
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {audits.map((aud) => {
                    const isMatch = aud.variance === 0;
                    const isDeficit = aud.variance < 0;

                    return (
                      <tr
                        key={aud.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-xs text-slate-900 font-mono-tabular">
                            {formatDisplayDate(aud.startDate)} -{' '}
                            {formatDisplayDate(aud.endDate)}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                            Diaudit: {formatDisplayDateTime(aud.auditedAt)}
                          </p>
                          {aud.channelBreakdown && (
                            <p className="text-[11px] text-slate-500 mt-1 font-mono-tabular">
                              Tunai {formatRupiah(aud.channelBreakdown.actualTunai)} · Bank{' '}
                              {formatRupiah(aud.channelBreakdown.actualBank)} · E-Wallet{' '}
                              {formatRupiah(aud.channelBreakdown.actualEwallet)}
                            </p>
                          )}
                          <p className="text-xs text-slate-600 italic mt-1">
                            &ldquo;{aud.notes}&rdquo;
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right text-xs font-medium font-mono-tabular text-slate-700">
                          {formatRupiah(aud.systemBalance)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right text-xs font-bold font-mono-tabular text-slate-900">
                          {formatRupiah(aud.actualBalance)}
                        </td>
                        <td
                          className={`py-3.5 px-4 whitespace-nowrap text-right text-xs font-bold font-mono-tabular ${
                            isMatch
                              ? 'text-emerald-700'
                              : isDeficit
                              ? 'text-rose-700'
                              : 'text-blue-700'
                          }`}
                        >
                          {aud.variance > 0 ? '+' : ''}
                          {formatRupiah(aud.variance)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-center text-xs font-semibold">
                          {isMatch ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Sesuai</span>
                            </span>
                          ) : isDeficit ? (
                            <span className="inline-flex items-center gap-1 text-rose-700">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Defisit</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-blue-700">
                              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Surplus</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteAudit(aud.id)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                            title="Hapus Laporan"
                            aria-label="Hapus laporan audit"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {audits.length === 0 && (
              <div className="py-12 px-4 text-center">
                <div className="inline-flex p-3 bg-blue-50 rounded-xl mb-3 text-blue-600">
                  <ClipboardList className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Belum ada riwayat audit mingguan
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Lakukan opname kas setiap 1 minggu sekali untuk menjaga akurasi keuangan.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
