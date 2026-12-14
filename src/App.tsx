import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardCheck,
  Download,
  Receipt,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { AuditSection } from './components/AuditSection';
import { ConfirmModal } from './components/ConfirmModal';
import { EWalletSyncModal } from './components/EWalletSyncModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ResetActionType, ResetDataModal } from './components/ResetDataModal';
import { SummaryCards } from './components/SummaryCards';
import { Toast } from './components/Toast';
import { TransactionForm } from './components/TransactionForm';
import { TransactionTable } from './components/TransactionTable';
import {
  getDefaultData,
  STORAGE_KEY_AUDIT,
  STORAGE_KEY_AUTOSYNC,
  STORAGE_KEY_INITIALIZED,
  STORAGE_KEY_TX,
} from './data/defaultData';
import {
  AccountFilter,
  ActiveTab,
  EWalletMutation,
  EWalletStatusInfo,
  FilterType,
  Transaction,
  WeeklyAudit,
} from './types/finance';
import {
  generateFinanceCSV,
  getLocalDateString,
  getLocalDateTimeString,
} from './utils/formatters';

interface ModalState {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: (() => void) | null;
}

function loadInitialData(): {
  txs: Transaction[];
  audits: WeeklyAudit[];
  autoSync: boolean;
} {
  let autoSync = true;
  try {
    const savedAutoSync = localStorage.getItem(STORAGE_KEY_AUTOSYNC);
    if (savedAutoSync !== null) {
      autoSync = savedAutoSync === 'true';
    }
    const initialized = localStorage.getItem(STORAGE_KEY_INITIALIZED) === 'true';
    const savedTx = localStorage.getItem(STORAGE_KEY_TX);
    const savedAudit = localStorage.getItem(STORAGE_KEY_AUDIT);
    if (savedTx !== null || savedAudit !== null || initialized) {
      return {
        txs: savedTx ? (JSON.parse(savedTx) as Transaction[]) : [],
        audits: savedAudit ? (JSON.parse(savedAudit) as WeeklyAudit[]) : [],
        autoSync,
      };
    }
  } catch {
    // Fall back to default sample data if storage is corrupted
  }
  const defaults = getDefaultData();
  return { txs: defaults.sampleTx, audits: defaults.sampleAudits, autoSync };
}

export default function App() {
  const initialData = useMemo(() => loadInitialData(), []);

  const [transactions, setTransactions] = useState<Transaction[]>(initialData.txs);
  const [audits, setAudits] = useState<WeeklyAudit[]>(initialData.audits);
  const [activeTab, setActiveTab] = useState<ActiveTab>('transaksi');
  const [filterType, setFilterType] = useState<FilterType>('semua');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [ewalletModalOpen, setEwalletModalOpen] = useState<boolean>(false);
  const [resetModalOpen, setResetModalOpen] = useState<boolean>(false);
  const [ewalletStatus, setEwalletStatus] = useState<EWalletStatusInfo | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(initialData.autoSync);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [modalState, setModalState] = useState<ModalState>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
  });

  const [toast, setToast] = useState<{ message: string; visible: boolean }>({
    message: '',
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);
  const transactionsRef = useRef<Transaction[]>(transactions);

  useEffect(() => {
    transactionsRef.current = transactions;
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INITIALIZED, 'true');
      localStorage.setItem(STORAGE_KEY_TX, JSON.stringify(transactions));
      localStorage.setItem(STORAGE_KEY_AUDIT, JSON.stringify(audits));
      localStorage.setItem(STORAGE_KEY_AUTOSYNC, String(autoSyncEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [transactions, audits, autoSyncEnabled]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, visible: true });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3000);
  }, []);

  const importEWalletMutations = useCallback((mutations: EWalletMutation[]): number => {
    const existingRefs = new Set(
      transactionsRef.current.map((t) => t.externalRefId).filter(Boolean)
    );
    const incoming: Transaction[] = [];

    mutations.forEach((m) => {
      if (m.direction !== 'credit' || m.amount <= 0) return;
      if (existingRefs.has(m.refId)) return;
      existingRefs.add(m.refId);
      incoming.push({
        id: `ew-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'pendapatan',
        amount: m.amount,
        category: 'Mutasi E-Wallet',
        desc: m.description,
        datetime: m.timestamp,
        method: 'E-Wallet',
        debtStatus: 'Lunas',
        source: 'ewallet-sync',
        ewalletProvider: m.provider,
        externalRefId: m.refId,
      });
    });

    if (incoming.length > 0) {
      setTransactions((prev) => {
        const currentRefs = new Set(prev.map((t) => t.externalRefId).filter(Boolean));
        const unique = incoming.filter(
          (tx) => tx.externalRefId && !currentRefs.has(tx.externalRefId)
        );
        return unique.length > 0 ? [...unique, ...prev] : prev;
      });
    }

    return incoming.length;
  }, []);

  const fetchEWalletStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ewallet/status');
      if (res.ok) {
        const data = (await res.json()) as EWalletStatusInfo;
        setEwalletStatus(data);
      }
    } catch {
      // Ignore network errors during background status check
    }
  }, []);

  const syncEWalletMutations = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      try {
        const res = await fetch('/api/ewallet/mutations');
        if (!res.ok) {
          if (!silent) showToast('Gagal menyinkronkan mutasi E-Wallet');
          return;
        }
        const data = (await res.json()) as {
          mutations: EWalletMutation[];
          feedError?: string | null;
        };
        setLastSyncedAt(getLocalDateTimeString());
        const addedCount = importEWalletMutations(data.mutations || []);
        if (addedCount > 0) {
          showToast(
            `${addedCount} mutasi masuk E-Wallet disinkronkan ke Pendapatan`
          );
        } else if (!silent) {
          showToast(
            data.feedError || 'Semua mutasi E-Wallet sudah tersinkron di Pendapatan'
          );
        }
      } catch {
        if (!silent) showToast('Tidak dapat terhubung ke server sinkronisasi');
      } finally {
        setIsSyncing(false);
      }
    },
    [importEWalletMutations, showToast]
  );

  useEffect(() => {
    void fetchEWalletStatus();
    if (!autoSyncEnabled) return;
    void syncEWalletMutations(true);
    const intervalId = window.setInterval(() => {
      void syncEWalletMutations(true);
    }, 10000);
    return () => window.clearInterval(intervalId);
  }, [autoSyncEnabled, fetchEWalletStatus, syncEWalletMutations]);

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let totalDebtUnpaid = 0;
    let countIn = 0;
    let countOut = 0;
    let countDebt = 0;
    let countDebtAll = 0;
    let tunaiBalance = 0;
    let bankBalance = 0;
    let ewalletBalance = 0;
    let ewalletSyncCount = 0;

    transactions.forEach((tx) => {
      if (tx.type === 'pendapatan') {
        totalIn += tx.amount;
        countIn += 1;
        if (tx.method === 'Tunai') tunaiBalance += tx.amount;
        else if (tx.method === 'Rekening Bank') bankBalance += tx.amount;
        else if (tx.method === 'E-Wallet') ewalletBalance += tx.amount;
      } else if (tx.type === 'pengeluaran') {
        totalOut += tx.amount;
        countOut += 1;
        if (tx.method === 'Tunai') tunaiBalance -= tx.amount;
        else if (tx.method === 'Rekening Bank') bankBalance -= tx.amount;
        else if (tx.method === 'E-Wallet') ewalletBalance -= tx.amount;
      } else if (tx.type === 'hutang') {
        countDebtAll += 1;
        if (tx.debtStatus === 'Belum Lunas') {
          totalDebtUnpaid += tx.amount;
          countDebt += 1;
        }
      }

      if (tx.source === 'ewallet-sync') {
        ewalletSyncCount += 1;
      }
    });

    return {
      saldoKas: totalIn - totalOut,
      totalIn,
      totalOut,
      totalDebtUnpaid,
      countIn,
      countOut,
      countDebt,
      countDebtAll,
      tunaiBalance,
      bankBalance,
      ewalletBalance,
      ewalletSyncCount,
    };
  }, [transactions]);

  const syncedEWalletTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.source === 'ewallet-sync')
        .sort(
          (a, b) =>
            new Date(b.datetime).getTime() - new Date(a.datetime).getTime()
        ),
    [transactions]
  );

  const handleSaveTransaction = (
    txData: Omit<Transaction, 'id'>,
    existingId?: string
  ) => {
    if (existingId) {
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.id === existingId ? { ...txData, id: existingId } : tx
        )
      );
      setEditingTx(null);
      showToast('Catatan transaksi berhasil diperbarui');
    } else {
      const newTx: Transaction = {
        ...txData,
        id: `tx-${Date.now()}`,
      };
      setTransactions((prev) => [newTx, ...prev]);
      showToast('Transaksi baru berhasil disimpan');
    }
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleDebtPaid = (id: string) => {
    let updatedStatus = '';
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== id || tx.type !== 'hutang') return tx;
        const nextStatus =
          tx.debtStatus === 'Belum Lunas' ? 'Lunas' : 'Belum Lunas';
        updatedStatus = nextStatus;
        return {
          ...tx,
          debtStatus: nextStatus,
          settledAt:
            nextStatus === 'Lunas' ? getLocalDateTimeString() : undefined,
        };
      })
    );
    if (updatedStatus) {
      showToast(`Status hutang diubah menjadi ${updatedStatus}`);
    }
  };

  const handleDeleteTransaction = (id: string) => {
    setModalState({
      isOpen: true,
      title: 'Hapus Catatan Transaksi',
      message:
        'Apakah Anda yakin ingin menghapus catatan transaksi ini? Tindakan ini akan memengaruhi perhitungan saldo kas.',
      onConfirm: () => {
        setTransactions((prev) => prev.filter((t) => t.id !== id));
        if (editingTx?.id === id) {
          setEditingTx(null);
        }
        showToast('Transaksi telah dihapus');
      },
    });
  };

  const handleAddAudit = (audit: WeeklyAudit) => {
    setAudits((prev) => [audit, ...prev]);
    showToast('Laporan opname & audit mingguan berhasil disimpan');
  };

  const handleDeleteAudit = (id: string) => {
    setModalState({
      isOpen: true,
      title: 'Hapus Riwayat Audit',
      message:
        'Apakah Anda yakin ingin menghapus catatan laporan opname mingguan ini?',
      onConfirm: () => {
        setAudits((prev) => prev.filter((a) => a.id !== id));
        showToast('Laporan audit dihapus');
      },
    });
  };

  const handleExportCSV = () => {
    const csvBody = generateFinanceCSV(transactions, audits);
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan_Keuangan_Audit_${getLocalDateString()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('File CSV laporan berhasil diunduh');
  };

  const handleExecuteReset = (action: ResetActionType) => {
    if (action === 'clear-all') {
      setTransactions([]);
      setAudits([]);
      setEditingTx(null);
      showToast('Semua data dikosongkan. Nominal direset ke Rp 0');
      return;
    }
    if (action === 'clear-pendapatan') {
      setTransactions((prev) => prev.filter((tx) => tx.type !== 'pendapatan'));
      if (editingTx?.type === 'pendapatan') setEditingTx(null);
      showToast('Semua data pendapatan telah dihapus');
      return;
    }
    if (action === 'clear-pengeluaran') {
      setTransactions((prev) => prev.filter((tx) => tx.type !== 'pengeluaran'));
      if (editingTx?.type === 'pengeluaran') setEditingTx(null);
      showToast('Semua data pengeluaran telah dihapus');
      return;
    }
    if (action === 'clear-hutang') {
      setTransactions((prev) => prev.filter((tx) => tx.type !== 'hutang'));
      if (editingTx?.type === 'hutang') setEditingTx(null);
      showToast('Semua data hutang telah dihapus');
      return;
    }
    if (action === 'clear-audits') {
      setAudits([]);
      showToast('Semua riwayat audit mingguan telah dihapus');
      return;
    }
    if (action === 'restore-demo') {
      const defaults = getDefaultData();
      setTransactions(defaults.sampleTx);
      setAudits(defaults.sampleAudits);
      setEditingTx(null);
      showToast('Data contoh (demo) berhasil dipulihkan');
    }
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false, onConfirm: null }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 gap-6">
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <div className="bg-blue-50 p-2 rounded-lg text-blue-600">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                KasKu <span className="text-blue-600">Audit</span>
              </h1>
            </div>

            <nav
              aria-label="Navigasi utama"
              className="hidden md:flex items-center gap-6 text-sm font-medium"
            >
              <button
                type="button"
                onClick={() => setActiveTab('transaksi')}
                className={`py-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'transaksi'
                    ? 'text-blue-600 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Catatan Harian
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className={`py-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'audit'
                    ? 'text-blue-600 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Opname &amp; Audit Mingguan
              </button>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-colors border border-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                title="Reset & Hapus Data"
              >
                <RotateCcw className="w-4 h-4 text-rose-600" aria-hidden="true" />
                <span>Reset Data</span>
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Ekspor CSV</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <SummaryCards
          saldoKas={summary.saldoKas}
          totalIn={summary.totalIn}
          totalOut={summary.totalOut}
          totalDebtUnpaid={summary.totalDebtUnpaid}
          countIn={summary.countIn}
          countOut={summary.countOut}
          countDebt={summary.countDebt}
          tunaiBalance={summary.tunaiBalance}
          bankBalance={summary.bankBalance}
          ewalletBalance={summary.ewalletBalance}
          ewalletSyncCount={summary.ewalletSyncCount}
          autoSyncEnabled={autoSyncEnabled}
          onOpenEWalletSync={() => {
            void fetchEWalletStatus();
            setEwalletModalOpen(true);
          }}
        />

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex border-b border-slate-200 px-4 sm:px-6 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('transaksi')}
              className={`flex items-center gap-2 py-4 px-4 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'transaksi'
                  ? 'border-blue-600 text-blue-600 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 font-medium'
              }`}
            >
              <Receipt className="w-4 h-4" aria-hidden="true" />
              <span>Catatan Keuangan Harian</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`flex items-center gap-2 py-4 px-4 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'audit'
                  ? 'border-blue-600 text-blue-600 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 font-medium'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>Tabel Opname &amp; Audit Mingguan</span>
            </button>
          </div>

          {activeTab === 'transaksi' ? (
            <div className="p-4 sm:p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <TransactionForm
                  editingTx={editingTx}
                  onSave={handleSaveTransaction}
                  onCancelEdit={() => setEditingTx(null)}
                  onNotify={showToast}
                />
                <TransactionTable
                  transactions={transactions}
                  filterType={filterType}
                  accountFilter={accountFilter}
                  searchQuery={searchQuery}
                  onFilterChange={setFilterType}
                  onAccountFilterChange={setAccountFilter}
                  onSearchChange={setSearchQuery}
                  onToggleDebtPaid={handleToggleDebtPaid}
                  onEdit={handleEditTransaction}
                  onDelete={handleDeleteTransaction}
                />
              </div>
            </div>
          ) : (
            <AuditSection
              transactions={transactions}
              audits={audits}
              onAddAudit={handleAddAudit}
              onDeleteAudit={handleDeleteAudit}
            />
          )}
        </div>
      </main>

      <EWalletSyncModal
        isOpen={ewalletModalOpen}
        onClose={() => setEwalletModalOpen(false)}
        statusInfo={ewalletStatus}
        autoSyncEnabled={autoSyncEnabled}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        syncedTransactions={syncedEWalletTransactions}
        onToggleAutoSync={setAutoSyncEnabled}
        onManualSync={() => syncEWalletMutations(false)}
        onImportMutations={importEWalletMutations}
        onNotify={showToast}
      />

      <ResetDataModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        totalIn={summary.totalIn}
        countIn={summary.countIn}
        totalOut={summary.totalOut}
        countOut={summary.countOut}
        totalDebt={summary.totalDebtUnpaid}
        countDebt={summary.countDebtAll}
        countAudits={audits.length}
        onExecuteReset={handleExecuteReset}
      />

      <ConfirmModal
        isOpen={modalState.isOpen}
        title={modalState.title}
        message={modalState.message}
        onConfirm={() => {
          if (modalState.onConfirm) modalState.onConfirm();
          closeModal();
        }}
        onCancel={closeModal}
      />

      <OfflineIndicator />
      <Toast message={toast.message} visible={toast.visible} />
    </div>
  );
}
