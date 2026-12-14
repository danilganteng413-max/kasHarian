import React, { useEffect, useState } from 'react';
import { Check, Clock, Edit3, PlusCircle, Save, X } from 'lucide-react';
import {
  DebtStatus,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  formatCurrencyInput,
  getLocalDateTimeString,
  parseRupiah,
} from '../utils/formatters';

interface TransactionFormProps {
  editingTx: Transaction | null;
  onSave: (txData: Omit<Transaction, 'id'>, existingId?: string) => void;
  onCancelEdit: () => void;
  onNotify: (message: string) => void;
}

const CATEGORY_PRESETS: Record<TransactionType, string[]> = {
  pendapatan: ['Penjualan', 'Jasa', 'Modal', 'Lainnya'],
  pengeluaran: ['Operasional', 'Bahan Baku', 'Utilitas', 'Gaji', 'Lainnya'],
  hutang: ['Supplier', 'Pinjaman', 'Cicilan', 'Lainnya'],
};

export function TransactionForm({
  editingTx,
  onSave,
  onCancelEdit,
  onNotify,
}: TransactionFormProps) {
  const [type, setType] = useState<TransactionType>('pendapatan');
  const [amountInput, setAmountInput] = useState<string>('');
  const [category, setCategory] = useState<string>('Penjualan');
  const [desc, setDesc] = useState<string>('');
  const [datetime, setDatetime] = useState<string>(() => getLocalDateTimeString());
  const [method, setMethod] = useState<PaymentMethod>('Tunai');
  const [debtStatus, setDebtStatus] = useState<DebtStatus>('Belum Lunas');
  const [dueDate, setDueDate] = useState<string>('');

  useEffect(() => {
    if (editingTx) {
      setType(editingTx.type);
      setAmountInput(formatCurrencyInput(editingTx.amount.toString()));
      setCategory(editingTx.category || CATEGORY_PRESETS[editingTx.type][0]);
      setDesc(editingTx.desc);
      setDatetime(editingTx.datetime);
      setMethod(editingTx.method);
      setDebtStatus(editingTx.debtStatus);
      setDueDate(editingTx.dueDate || '');
    } else {
      setType('pendapatan');
      setAmountInput('');
      setCategory('Penjualan');
      setDesc('');
      setDatetime(getLocalDateTimeString());
      setMethod('Tunai');
      setDebtStatus('Belum Lunas');
      setDueDate('');
    }
  }, [editingTx]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (!editingTx) {
      setCategory(CATEGORY_PRESETS[nextType][0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseRupiah(amountInput);
    if (amount <= 0) {
      onNotify('Jumlah nominal harus lebih dari Rp 0');
      return;
    }

    onSave(
      {
        type,
        amount,
        category: category.trim() || CATEGORY_PRESETS[type][0],
        desc: desc.trim(),
        datetime,
        method,
        debtStatus: type === 'hutang' ? debtStatus : 'Lunas',
        dueDate: type === 'hutang' && dueDate ? dueDate : undefined,
        source: editingTx?.source || 'manual',
        ewalletProvider: editingTx?.ewalletProvider,
        externalRefId: editingTx?.externalRefId,
        settledAt:
          type === 'hutang' && debtStatus === 'Lunas'
            ? editingTx?.settledAt || getLocalDateTimeString()
            : undefined,
      },
      editingTx?.id
    );

    if (!editingTx) {
      setType('pendapatan');
      setAmountInput('');
      setCategory('Penjualan');
      setDesc('');
      setDatetime(getLocalDateTimeString());
      setMethod('Tunai');
      setDebtStatus('Belum Lunas');
      setDueDate('');
    }
  };

  return (
    <div className="lg:col-span-4 bg-slate-50/70 p-5 rounded-xl border border-slate-200 h-fit">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          {editingTx ? (
            <>
              <Edit3 className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Edit Transaksi</span>
            </>
          ) : (
            <>
              <PlusCircle className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Catat Transaksi Baru</span>
            </>
          )}
        </h3>
        {editingTx ? (
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Batal Edit
          </button>
        ) : (
          (amountInput || desc) && (
            <button
              type="button"
              onClick={() => {
                setAmountInput('');
                setDesc('');
                setDueDate('');
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset Input
            </button>
          )
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-1.5">
            Jenis Transaksi
          </span>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-200/70 rounded-lg">
            {(['pendapatan', 'pengeluaran', 'hutang'] as TransactionType[]).map(
              (option) => {
                const isSelected = type === option;
                const label =
                  option === 'pendapatan'
                    ? 'Pendapatan'
                    : option === 'pengeluaran'
                    ? 'Pengeluaran'
                    : 'Hutang';
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleTypeChange(option)}
                    className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 bg-transparent'
                    }`}
                  >
                    {label}
                  </button>
                );
              }
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="tx-amount"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Jumlah (Rp)
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 text-sm font-medium">
              Rp
            </span>
            <input
              id="tx-amount"
              type="text"
              inputMode="numeric"
              required
              placeholder="0"
              value={amountInput}
              onChange={(e) => setAmountInput(formatCurrencyInput(e.target.value))}
              className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            {amountInput && (
              <button
                type="button"
                onClick={() => setAmountInput('')}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Reset nominal"
                title="Reset nominal"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="tx-category"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Kategori
          </label>
          <div className="flex flex-wrap gap-1 mb-1.5">
            {CATEGORY_PRESETS[type].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCategory(preset)}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                  category === preset
                    ? 'bg-blue-100 text-blue-700 font-semibold'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            id="tx-category"
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori transaksi..."
            className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="tx-desc"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Keterangan Detail
          </label>
          <input
            id="tx-desc"
            type="text"
            required
            placeholder="Contoh: Penjualan Harian, Belanja Bahan, Pinjaman..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label
              htmlFor="tx-datetime"
              className="block text-xs font-semibold text-slate-700"
            >
              Tanggal &amp; Waktu
            </label>
            <button
              type="button"
              onClick={() => setDatetime(getLocalDateTimeString())}
              className="text-xs text-blue-600 hover:underline font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>Waktu Sekarang</span>
            </button>
          </div>
          <input
            id="tx-datetime"
            type="datetime-local"
            required
            value={datetime}
            onChange={(e) => setDatetime(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="tx-method"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Metode Pembayaran / Akun
          </label>
          <select
            id="tx-method"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="Tunai">Tunai (Kas Fisik)</option>
            <option value="Rekening Bank">Rekening Bank (Transfer)</option>
            <option value="E-Wallet">E-Wallet (QRIS / Dana / OVO)</option>
          </select>
        </div>

        {type === 'hutang' && (
          <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-debt-status"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Status Hutang
              </label>
              <select
                id="tx-debt-status"
                value={debtStatus}
                onChange={(e) => setDebtStatus(e.target.value as DebtStatus)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="Belum Lunas">Belum Lunas</option>
                <option value="Lunas">Lunas</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="tx-due-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Jatuh Tempo (Opsional)
              </label>
              <input
                id="tx-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          {editingTx ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Perbarui Transaksi</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Transaksi</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
