import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { EWalletMutation, EWalletStatusInfo, Transaction } from '../types/finance';
import { parseEWalletCsvClient } from '../utils/ewalletCsvParser';
import { formatDisplayDateTime, formatRupiah } from '../utils/formatters';

interface EWalletSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  statusInfo: EWalletStatusInfo | null;
  autoSyncEnabled: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncedTransactions: Transaction[];
  onToggleAutoSync: (enabled: boolean) => void;
  onManualSync: () => Promise<void>;
  onImportMutations: (mutations: EWalletMutation[]) => number;
  onNotify: (msg: string) => void;
}

type SyncTab = 'auto' | 'csv' | 'webhook';

export function EWalletSyncModal({
  isOpen,
  onClose,
  statusInfo,
  autoSyncEnabled,
  isSyncing,
  lastSyncedAt,
  syncedTransactions,
  onToggleAutoSync,
  onManualSync,
  onImportMutations,
  onNotify,
}: EWalletSyncModalProps) {
  const [activeTab, setActiveTab] = useState<SyncTab>('auto');
  const [defaultProvider, setDefaultProvider] = useState<string>('QRIS');
  const [csvText, setCsvText] = useState<string>('');
  const [parsedPreview, setParsedPreview] = useState<{
    mutations: EWalletMutation[];
    skippedDebits: number;
    totalRows: number;
  } | null>(null);
  const [isParsingCsv, setIsParsingCsv] = useState<boolean>(false);
  const [copiedWebhook, setCopiedWebhook] = useState<boolean>(false);

  if (!isOpen) return null;

  const existingRefs = new Set(
    syncedTransactions.map((tx) => tx.externalRefId).filter(Boolean)
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 450_000) {
      onNotify('Ukuran file CSV maksimal 450KB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setCsvText(content);
      setParsedPreview(null);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleParseCsv = async () => {
    if (!csvText.trim()) {
      onNotify('Pilih file CSV atau tempel isi mutasi terlebih dahulu');
      return;
    }
    setIsParsingCsv(true);
    try {
      const res = await fetch('/api/ewallet/import-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText, defaultProvider }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) {
          onNotify(data.error || 'Gagal membaca file CSV mutasi');
          return;
        }
        setParsedPreview(data);
        return;
      }
      setParsedPreview(parseEWalletCsvClient(csvText, defaultProvider));
    } catch {
      setParsedPreview(parseEWalletCsvClient(csvText, defaultProvider));
    } finally {
      setIsParsingCsv(false);
    }
  };

  const handleCommitCsvMutations = () => {
    if (!parsedPreview || parsedPreview.mutations.length === 0) return;
    const added = onImportMutations(parsedPreview.mutations);
    if (added > 0) {
      onNotify(`${added} mutasi masuk E-Wallet tersinkron ke Pendapatan`);
      setCsvText('');
      setParsedPreview(null);
    } else {
      onNotify('Semua mutasi dari CSV ini sudah tercatat sebelumnya');
    }
  };

  const handleCopyWebhook = async () => {
    const url = statusInfo?.webhookUrl || `${window.location.origin}/api/ewallet/webhook`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWebhook(true);
      onNotify('URL Webhook E-Wallet disalin');
      window.setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      onNotify('Gagal menyalin URL webhook');
    }
  };

  const webhookDisplayUrl =
    statusInfo?.webhookUrl || `${window.location.origin}/api/ewallet/webhook`;

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ewallet-modal-title"
    >
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3
              id="ewallet-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Sinkronisasi Langsung E-Wallet ke Pendapatan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap mutasi kredit masuk (QRIS, GoPay, DANA, OVO, ShopeePay) otomatis masuk sebagai Pendapatan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 px-6 bg-slate-50/70 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('auto')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'auto'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sinkronisasi Langsung</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('csv')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'csv'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Impor Mutasi CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('webhook')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'webhook'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Endpoint Webhook</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'auto' && (
            <div className="space-y-5">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Sinkronisasi Otomatis ke Pendapatan
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Memeriksa mutasi E-Wallet masuk dari server setiap 10 detik dan menyimpannya ke Pendapatan tanpa duplikasi.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoSyncEnabled}
                  onClick={() => onToggleAutoSync(!autoSyncEnabled)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    autoSyncEnabled
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {autoSyncEnabled ? 'Auto-Sync Aktif' : 'Aktifkan Auto-Sync'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-y border-slate-200">
                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    Feed API Server:{' '}
                    <span className="font-semibold text-slate-900">
                      {statusInfo?.feedConfigured
                        ? 'Terhubung (EWALLET_FEED_URL)'
                        : 'Mode Webhook & Impor CSV'}
                    </span>
                  </p>
                  <p className="font-mono-tabular text-slate-500">
                    Pemeriksaan terakhir:{' '}
                    {lastSyncedAt ? formatDisplayDateTime(lastSyncedAt) : 'Belum dijalankan'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onManualSync}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isSyncing ? 'Menyinkronkan...' : 'Tarik Mutasi Sekarang'}</span>
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-xs font-bold text-slate-800">
                    Riwayat Mutasi E-Wallet Tersinkron (Masuk ke Pendapatan)
                  </h4>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {syncedTransactions.length} mutasi
                  </span>
                </div>

                {syncedTransactions.length === 0 ? (
                  <div className="py-8 px-4 text-center bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs font-semibold text-slate-700">
                      Belum ada mutasi E-Wallet yang tersinkron
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Gunakan tab Impor Mutasi CSV atau kirim payload dari payment gateway ke Endpoint Webhook untuk mulai sinkronisasi ke Pendapatan.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <th className="py-2.5 px-3">Waktu &amp; Ref</th>
                          <th className="py-2.5 px-3">Keterangan</th>
                          <th className="py-2.5 px-3 text-right">Pendapatan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {syncedTransactions.slice(0, 15).map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2.5 px-3 font-mono-tabular text-slate-600 whitespace-nowrap">
                              <div>{formatDisplayDateTime(tx.datetime)}</div>
                              {tx.externalRefId && (
                                <div className="text-[11px] text-slate-400">
                                  {tx.ewalletProvider || 'E-Wallet'} · {tx.externalRefId}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-800 font-medium">
                              {tx.desc}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold font-mono-tabular text-emerald-700 whitespace-nowrap">
                              + {formatRupiah(tx.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'csv' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ewallet-provider"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Provider E-Wallet Default
                  </label>
                  <select
                    id="ewallet-provider"
                    value={defaultProvider}
                    onChange={(e) => setDefaultProvider(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="QRIS">QRIS Merchant</option>
                    <option value="GoPay">GoPay / GoBiz</option>
                    <option value="DANA">DANA Bisnis</option>
                    <option value="OVO">OVO Merchant</option>
                    <option value="ShopeePay">ShopeePay</option>
                    <option value="LinkAja">LinkAja</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ewallet-csv-file"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Unggah File Mutasi (.csv / .tsv)
                  </label>
                  <label
                    htmlFor="ewallet-csv-file"
                    className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">Pilih file ekspor mutasi E-Wallet...</span>
                  </label>
                  <input
                    id="ewallet-csv-file"
                    type="file"
                    accept=".csv,.tsv,.txt,text/csv"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ewallet-csv-text"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Atau Tempel Data CSV Mutasi E-Wallet
                </label>
                <textarea
                  id="ewallet-csv-text"
                  rows={5}
                  value={csvText}
                  onChange={(e) => {
                    setCsvText(e.target.value);
                    setParsedPreview(null);
                  }}
                  placeholder={
                    'Tanggal,Keterangan,Tipe,Nominal,Referensi\n2026-12-14 09:15,Pembayaran QRIS Pelanggan,Masuk,125000,QR-99812'
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Hanya mutasi kredit masuk (pendapatan) yang akan disinkronkan. Baris debit/penarikan dilewati otomatis.
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isParsingCsv || !csvText.trim()}
                  onClick={handleParseCsv}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isParsingCsv ? 'Memproses CSV...' : 'Periksa Mutasi Masuk'}
                </button>
              </div>

              {parsedPreview && (
                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      Ditemukan {parsedPreview.mutations.length} mutasi masuk
                    </span>
                    <span className="text-slate-500">
                      {parsedPreview.skippedDebits} baris keluar dilewati ·{' '}
                      {
                        parsedPreview.mutations.filter((m) =>
                          existingRefs.has(m.refId)
                        ).length
                      }{' '}
                      duplikat
                    </span>
                  </div>

                  {parsedPreview.mutations.length > 0 && (
                    <>
                      <div className="max-h-44 overflow-y-auto bg-white border border-slate-200 rounded-md">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                              <th className="py-2 px-3">Waktu</th>
                              <th className="py-2 px-3">Keterangan</th>
                              <th className="py-2 px-3 text-right">Nominal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {parsedPreview.mutations.map((m) => {
                              const isDup = existingRefs.has(m.refId);
                              return (
                                <tr
                                  key={m.refId}
                                  className={isDup ? 'opacity-50' : ''}
                                >
                                  <td className="py-2 px-3 font-mono-tabular whitespace-nowrap">
                                    {formatDisplayDateTime(m.timestamp)}
                                  </td>
                                  <td className="py-2 px-3">
                                    {m.description}{' '}
                                    <span className="text-slate-400">
                                      · {m.provider}
                                      {isDup ? ' · Sudah ada' : ''}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-right font-bold font-mono-tabular text-emerald-700 whitespace-nowrap">
                                    + {formatRupiah(m.amount)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleCommitCsvMutations}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Sinkronkan ke Pendapatan
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'webhook' && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  URL Webhook Penerima Mutasi E-Wallet (POST JSON)
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono-tabular text-slate-800 truncate">
                    {webhookDisplayUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedWebhook ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Salin URL</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-1.5">
                  {statusInfo?.secretProtected
                    ? 'Proteksi aktif: sertakan header x-webhook-secret sesuai EWALLET_WEBHOOK_SECRET di server.'
                    : 'Dapat menerima notifikasi settlement Midtrans, Xendit, atau forwarder notifikasi QRIS/GoPay/DANA/OVO.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Format Payload JSON yang Didukung
                </p>
                <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono-tabular overflow-x-auto leading-relaxed">
{`{
  "refId": "QRIS-20261214-001",
  "provider": "QRIS",
  "amount": 150000,
  "description": "Pembayaran QRIS Meja 3",
  "direction": "credit",
  "timestamp": "2026-12-14T14:30:00+07:00"
}`}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
