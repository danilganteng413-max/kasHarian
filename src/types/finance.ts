export type TransactionType = 'pendapatan' | 'pengeluaran' | 'hutang';

export type PaymentMethod = 'Tunai' | 'Rekening Bank' | 'E-Wallet';

export type DebtStatus = 'Lunas' | 'Belum Lunas';

export type FilterType = 'semua' | TransactionType;

export type AccountFilter = 'semua' | PaymentMethod;

export type ActiveTab = 'transaksi' | 'audit';

export type AuditStatus = 'Sesuai' | 'Kurang' | 'Lebih';

export type TransactionSource = 'manual' | 'ewallet-sync';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  desc: string;
  datetime: string;
  method: PaymentMethod;
  debtStatus: DebtStatus;
  category?: string;
  source?: TransactionSource;
  ewalletProvider?: string;
  externalRefId?: string;
  dueDate?: string;
  settledAt?: string;
}

export interface ChannelAuditBreakdown {
  systemTunai: number;
  systemBank: number;
  systemEwallet: number;
  actualTunai: number;
  actualBank: number;
  actualEwallet: number;
}

export interface WeeklyAudit {
  id: string;
  startDate: string;
  endDate: string;
  systemBalance: number;
  actualBalance: number;
  variance: number;
  status: AuditStatus;
  notes: string;
  auditedAt: string;
  channelBreakdown?: ChannelAuditBreakdown;
}

export interface EWalletMutation {
  refId: string;
  provider: string;
  amount: number;
  description: string;
  timestamp: string;
  direction: 'credit';
  origin: 'webhook' | 'feed' | 'csv';
}

export interface EWalletStatusInfo {
  webhookUrl: string;
  feedConfigured: boolean;
  secretProtected: boolean;
  storedCount: number;
  lastReceivedAt: string | null;
}
