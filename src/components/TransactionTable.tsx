import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Inbox,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { AccountFilter, FilterType, Transaction } from '../types/finance';
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatRupiah,
} from '../utils/formatters';

interface TransactionTableProps {
  transactions: Transaction[];
  filterType: FilterType;
  accountFilter: AccountFilter;
  searchQuery: string;
  onFilterChange: (type: FilterType) => void;
  onAccountFilterChange: (account: AccountFilter) => void;
  onSearchChange: (query: string) => void;
  onToggleDebtPaid: (id: string) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

const FILTER_OPTIONS: { value: FilterType; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'pendapatan', label: 'Pendapatan' },
  { value: 'pengeluaran', label: 'Pengeluaran' },
  { value: 'hutang', label: 'Hutang' },
];

export function TransactionTable({
  transactions,
  filterType,
  accountFilter,
  searchQuery,
  onFilterChange,
  onAccountFilterChange,
  onSearchChange,
  onToggleDebtPaid,
  onEdit,
  onDelete,
}: TransactionTableProps) {
  const sorted = [...transactions].sort(
    (a, b) => new Date(b.datetime).getTime() - new Date(a.datetime).getTime()
  );

  const normalizedQuery = searchQuery.toLowerCase().trim();
  const filtered = sorted.filter((tx) => {
    const matchType = filterType === 'semua' || tx.type === filterType;
    const matchAccount = accountFilter === 'semua' || tx.method === accountFilter;
    const matchSearch =
      normalizedQuery === '' ||
      tx.desc.toLowerCase().includes(normalizedQuery) ||
      tx.method.toLowerCase().includes(normalizedQuery) ||
      (tx.category || '').toLowerCase().includes(normalizedQuery) ||
      (tx.ewalletProvider || '').toLowerCase().includes(normalizedQuery) ||
      (tx.externalRefId || '').toLowerCase().includes(normalizedQuery);
    return matchType && matchAccount && matchSearch;
  });

  const filteredNet = filtered.reduce((acc, tx) => {
    if (tx.type === 'pendapatan') return acc + tx.amount;
    if (tx.type === 'pengeluaran') return acc - tx.amount;
    return acc;
  }, 0);

  return (
    <div className="lg:col-span-8 space-y-4">
      <div className="flex flex-col xl:flex-row justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {FILTER_OPTIONS.map((opt) => {
              const isActive = filterType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onFilterChange(opt.value)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <select
            value={accountFilter}
            onChange={(e) => onAccountFilterChange(e.target.value as AccountFilter)}
            aria-label="Filter akun pembayaran"
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="semua">Semua Akun</option>
            <option value="Tunai">Tunai</option>
            <option value="Rekening Bank">Rekening Bank</option>
            <option value="E-Wallet">E-Wallet</option>
          </select>
        </div>

        <div className="relative w-full xl:w-64">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari keterangan, kategori, ref..."
            aria-label="Cari transaksi"
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="tabular-nums">
            Menampilkan <strong className="text-slate-800">{filtered.length}</strong>{' '}
            dari {transactions.length} transaksi
          </span>
          <span className="font-mono-tabular">
            Netto Tampil:{' '}
            <strong
              className={
                filteredNet >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }
            >
              {formatRupiah(filteredNet)}
            </strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Tanggal &amp; Waktu</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Keterangan &amp; Akun</th>
                <th className="py-3 px-4 text-right">Jumlah</th>
                <th className="py-3 px-4 text-center">Status / Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((tx) => {
                const isDebtPaid = tx.type === 'hutang' && tx.debtStatus === 'Lunas';

                let amountColor = 'text-amber-700';
                let amountPrefix = '';
                if (tx.type === 'pendapatan') {
                  amountColor = 'text-emerald-700';
                  amountPrefix = '+ ';
                } else if (tx.type === 'pengeluaran') {
                  amountColor = 'text-rose-700';
                  amountPrefix = '- ';
                } else if (isDebtPaid) {
                  amountColor = 'text-slate-400 line-through';
                }

                return (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 font-mono-tabular">
                      {formatDisplayDateTime(tx.datetime)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold">
                      {tx.type === 'pendapatan' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700">
                          <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pendapatan</span>
                        </span>
                      )}
                      {tx.type === 'pengeluaran' && (
                        <span className="inline-flex items-center gap-1.5 text-rose-700">
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pengeluaran</span>
                        </span>
                      )}
                      {tx.type === 'hutang' && (
                        <span className="inline-flex items-center gap-1.5 text-amber-700">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hutang</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                        {tx.desc}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                        {tx.category && <span>{tx.category}</span>}
                        {tx.category && <span aria-hidden="true">·</span>}
                        <span>{tx.method}</span>
                        {tx.source === 'ewallet-sync' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700 font-medium">
                              Sinkron {tx.ewalletProvider || 'E-Wallet'}
                            </span>
                          </>
                        )}
                        {tx.externalRefId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              Ref {tx.externalRefId}
                            </span>
                          </>
                        )}
                        {tx.type === 'hutang' && tx.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              Tempo {formatDisplayDate(tx.dueDate)}
                            </span>
                          </>
                        )}
                      </p>
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap text-right font-bold text-xs sm:text-sm font-mono-tabular ${amountColor}`}
                    >
                      {amountPrefix}
                      {formatRupiah(tx.amount)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {tx.type === 'hutang' ? (
                          <button
                            type="button"
                            onClick={() => onToggleDebtPaid(tx.id)}
                            title={
                              tx.settledAt
                                ? `Dilunasi pada ${formatDisplayDateTime(tx.settledAt)}`
                                : 'Klik untuk ubah status Lunas/Belum Lunas'
                            }
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              isDebtPaid
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {tx.debtStatus}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500 px-1.5">
                            Tercatat
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                          title="Edit transaksi"
                          aria-label={`Edit ${tx.desc}`}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx.id)}
                          className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                          title="Hapus transaksi"
                          aria-label={`Hapus ${tx.desc}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-12 px-4 text-center">
            <div className="inline-flex p-3 bg-blue-50 rounded-xl mb-3 text-blue-600">
              <Inbox className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Belum ada catatan transaksi
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery || filterType !== 'semua' || accountFilter !== 'semua'
                ? 'Tidak ada transaksi yang sesuai dengan filter atau kata kunci pencarian.'
                : 'Mulai catat pendapatan, pengeluaran, atau hutang pada formulir di samping.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
