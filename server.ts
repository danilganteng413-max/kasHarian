import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

dotenv.config();

export interface EWalletMutation {
  refId: string;
  provider: string;
  amount: number;
  description: string;
  timestamp: string; // YYYY-MM-DDTHH:mm
  direction: 'credit';
  origin: 'webhook' | 'feed' | 'csv';
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const MUTATIONS_FILE = path.resolve(DATA_DIR, 'ewallet-mutations.json');

if (!MUTATIONS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid data storage path configuration.');
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStoredMutations(): EWalletMutation[] {
  try {
    if (!fs.existsSync(MUTATIONS_FILE)) return [];
    const raw = fs.readFileSync(MUTATIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EWalletMutation[]) : [];
  } catch {
    return [];
  }
}

function writeStoredMutations(mutations: EWalletMutation[]): void {
  ensureDataDir();
  fs.writeFileSync(MUTATIONS_FILE, JSON.stringify(mutations.slice(0, 500), null, 2), 'utf8');
}

function toLocalDateTime(input?: string | number | Date): string {
  const date = input ? new Date(input) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const offset = safeDate.getTimezoneOffset() * 60000;
  return new Date(safeDate.getTime() - offset).toISOString().slice(0, 16);
}

function normalizeProvider(raw?: unknown): string {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return 'QRIS';
  const lower = text.toLowerCase();
  if (lower.includes('gopay')) return 'GoPay';
  if (lower.includes('dana')) return 'DANA';
  if (lower.includes('ovo')) return 'OVO';
  if (lower.includes('shopee')) return 'ShopeePay';
  if (lower.includes('linkaja')) return 'LinkAja';
  if (lower.includes('qris')) return 'QRIS';
  return text.slice(0, 32);
}

function sanitizeText(raw: unknown, fallback: string, maxLen = 160): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function parsePositiveAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim();
    if (!cleaned) return 0;
    // Handle decimal suffixes like .00 or ,00 before stripping non-digits
    const withoutDecimal = cleaned.replace(/[.,]\d{2}$/, '');
    const digits = withoutDecimal.replace(/[^0-9]/g, '');
    const num = parseInt(digits, 10);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }
  return 0;
}

function isPrivateOrMetadataHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host === '169.254.169.254' ||
    host.endsWith('.internal') ||
    host.endsWith('.local')
  ) {
    return true;
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  return false;
}

function validateSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrMetadataHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function verifyWebhookSecret(req: Request): boolean {
  const expectedSecret = process.env.EWALLET_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) return true;

  const headerSecret = req.header('x-webhook-secret') || '';
  const authHeader = req.header('authorization') || '';
  const bearerSecret = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const provided = headerSecret || bearerSecret;

  if (!provided) return false;

  const a = Buffer.from(expectedSecret, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function normalizeWebhookPayload(body: Record<string, unknown>): EWalletMutation | null {
  // 1. Midtrans format
  if (typeof body.transaction_status === 'string') {
    const status = body.transaction_status.toLowerCase();
    if (status !== 'settlement' && status !== 'capture') {
      return null;
    }
    const amount = parsePositiveAmount(body.gross_amount);
    if (amount <= 0 || amount > 1_000_000_000_000) return null;
    const provider = normalizeProvider(body.payment_type || body.acquirer || 'QRIS');
    const refId = sanitizeText(body.transaction_id || body.order_id, `MID-${Date.now()}`, 80);
    const description = sanitizeText(
      body.order_id ? `Pembayaran ${provider} (${String(body.order_id)})` : '',
      `Mutasi Masuk ${provider}`,
      160
    );
    const timestamp = toLocalDateTime(
      typeof body.settlement_time === 'string'
        ? body.settlement_time
        : typeof body.transaction_time === 'string'
        ? body.transaction_time
        : undefined
    );
    return { refId, provider, amount, description, timestamp, direction: 'credit', origin: 'webhook' };
  }

  // 2. Xendit format
  if (typeof body.status === 'string' && (body.paid_amount !== undefined || body.amount !== undefined)) {
    const status = body.status.toUpperCase();
    if (status !== 'PAID' && status !== 'SETTLED' && status !== 'SUCCEEDED') {
      return null;
    }
    const amount = parsePositiveAmount(body.paid_amount ?? body.amount);
    if (amount <= 0 || amount > 1_000_000_000_000) return null;
    const provider = normalizeProvider(body.payment_channel || body.ewallet_type || 'QRIS');
    const refId = sanitizeText(body.id || body.external_id, `XND-${Date.now()}`, 80);
    const description = sanitizeText(
      body.description || (body.external_id ? `Settlement ${provider} (${String(body.external_id)})` : ''),
      `Mutasi Masuk ${provider}`,
      160
    );
    const timestamp = toLocalDateTime(
      typeof body.paid_at === 'string'
        ? body.paid_at
        : typeof body.created === 'string'
        ? body.created
        : undefined
    );
    return { refId, provider, amount, description, timestamp, direction: 'credit', origin: 'webhook' };
  }

  // 3. Generic / Notification Forwarder format
  const dirRaw = typeof body.direction === 'string' ? body.direction.toLowerCase().trim() : 'credit';
  const isCredit = ['credit', 'in', 'masuk', 'cr', 'settlement', 'plus'].includes(dirRaw);
  if (!isCredit) return null;

  const amount = parsePositiveAmount(body.amount ?? body.nominal);
  if (amount <= 0 || amount > 1_000_000_000_000) return null;

  const provider = normalizeProvider(body.provider || body.wallet || body.channel);
  const refId = sanitizeText(
    body.refId || body.reference_id || body.id,
    `EW-${crypto.createHash('sha256').update(`${provider}|${amount}|${String(body.timestamp || '')}|${String(body.description || '')}`).digest('hex').slice(0, 14)}`,
    80
  );
  const description = sanitizeText(
    body.description || body.desc || body.keterangan,
    `Mutasi Masuk ${provider}`,
    160
  );
  const timestamp = toLocalDateTime(
    typeof body.timestamp === 'string' || typeof body.timestamp === 'number'
      ? body.timestamp
      : undefined
  );

  return {
    refId,
    provider,
    amount,
    description,
    timestamp,
    direction: 'credit',
    origin: 'webhook',
  };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvDateTime(raw: string): string {
  const cleaned = raw.trim().replace(/^"|"$/g, '');
  if (!cleaned) return toLocalDateTime();

  // Support DD/MM/YYYY HH:mm or DD-MM-YYYY HH:mm
  const idMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (idMatch) {
    const day = parseInt(idMatch[1], 10);
    const month = parseInt(idMatch[2], 10) - 1;
    const year = parseInt(idMatch[3], 10);
    const hour = idMatch[4] ? parseInt(idMatch[4], 10) : 12;
    const minute = idMatch[5] ? parseInt(idMatch[5], 10) : 0;
    const d = new Date(year, month, day, hour, minute);
    if (!Number.isNaN(d.getTime())) {
      return toLocalDateTime(d);
    }
  }

  return toLocalDateTime(cleaned);
}

function parseEWalletCsv(csvText: string, defaultProvider = 'QRIS'): {
  mutations: EWalletMutation[];
  skippedDebits: number;
  totalRows: number;
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { mutations: [], skippedDebits: 0, totalRows: 0 };
  }

  const sampleLine = lines[0];
  const delimiter =
    (sampleLine.match(/;/g)?.length ?? 0) > (sampleLine.match(/,/g)?.length ?? 0)
      ? ';'
      : (sampleLine.match(/\t/g)?.length ?? 0) > (sampleLine.match(/,/g)?.length ?? 0)
      ? '\t'
      : ',';

  const firstCells = splitCsvLine(lines[0], delimiter).map((c) => c.toLowerCase());
  const hasHeader = firstCells.some((c) =>
    /(tanggal|date|waktu|time|keterangan|desc|nominal|amount|kredit|credit|masuk|tipe|type|mutasi|provider|wallet)/.test(c)
  );

  let dateIdx = 0;
  let descIdx = 1;
  let amountIdx = 2;
  let creditIdx = -1;
  let debitIdx = -1;
  let typeIdx = -1;
  let providerIdx = -1;
  let refIdx = -1;

  if (hasHeader) {
    firstCells.forEach((col, idx) => {
      if (/(tanggal|date|waktu|time)/.test(col)) dateIdx = idx;
      else if (/(keterangan|uraian|desc|catatan|note|merchant)/.test(col)) descIdx = idx;
      else if (/(kredit|credit|masuk|inflow)/.test(col)) creditIdx = idx;
      else if (/(debit|keluar|outflow)/.test(col)) debitIdx = idx;
      else if (/(nominal|jumlah|amount|total|nilai)/.test(col)) amountIdx = idx;
      else if (/(tipe|jenis|type|mutasi|dk|arah)/.test(col)) typeIdx = idx;
      else if (/(provider|wallet|sumber|channel|aplikasi)/.test(col)) providerIdx = idx;
      else if (/(ref|referensi|trx|id)/.test(col)) refIdx = idx;
    });
  }

  const dataLines = hasHeader ? lines.slice(1, 2001) : lines.slice(0, 2000);
  const mutations: EWalletMutation[] = [];
  let skippedDebits = 0;

  dataLines.forEach((line, index) => {
    const cols = splitCsvLine(line, delimiter);
    if (cols.length < 2) return;

    const rawType = typeIdx >= 0 ? (cols[typeIdx] || '').toLowerCase() : '';
    const isExplicitDebit =
      /(debit|db|keluar|out|tarik|withdraw|biaya|fee)/.test(rawType) ||
      (debitIdx >= 0 && parsePositiveAmount(cols[debitIdx]) > 0 && parsePositiveAmount(cols[creditIdx]) === 0);

    const rawAmount =
      creditIdx >= 0
        ? cols[creditIdx]
        : cols[amountIdx] ?? cols[cols.length - 1];

    if (typeof rawAmount === 'string' && rawAmount.trim().startsWith('-')) {
      skippedDebits += 1;
      return;
    }

    if (isExplicitDebit) {
      skippedDebits += 1;
      return;
    }

    const amount = parsePositiveAmount(rawAmount);
    if (amount <= 0 || amount > 1_000_000_000_000) return;

    const rawDate = cols[dateIdx] || '';
    const rawDesc = cols[descIdx] || '';
    const provider = normalizeProvider(
      providerIdx >= 0 ? cols[providerIdx] : defaultProvider
    );
    const timestamp = parseCsvDateTime(rawDate);
    const description = sanitizeText(rawDesc, `Mutasi Masuk ${provider}`, 160);
    const rawRef = refIdx >= 0 ? cols[refIdx] : '';
    const refId = sanitizeText(
      rawRef,
      `CSV-${crypto
        .createHash('sha256')
        .update(`${timestamp}|${provider}|${amount}|${description}|${index}`)
        .digest('hex')
        .slice(0, 12)}`,
      80
    );

    mutations.push({
      refId,
      provider,
      amount,
      description,
      timestamp,
      direction: 'credit',
      origin: 'csv',
    });
  });

  return {
    mutations,
    skippedDebits,
    totalRows: dataLines.length,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/ewallet/status', (req: Request, res: Response) => {
    const stored = readStoredMutations();
    const baseUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/$/, '')
        : `${req.protocol}://${req.get('host')}`;

    res.json({
      webhookUrl: `${baseUrl}/api/ewallet/webhook`,
      feedConfigured: Boolean(process.env.EWALLET_FEED_URL?.trim()),
      secretProtected: Boolean(process.env.EWALLET_WEBHOOK_SECRET?.trim()),
      storedCount: stored.length,
      lastReceivedAt: stored[0]?.timestamp ?? null,
    });
  });

  app.post('/api/ewallet/webhook', (req: Request, res: Response) => {
    if (!verifyWebhookSecret(req)) {
      res.status(401).json({ error: 'Unauthorized webhook signature' });
      return;
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }

    const mutation = normalizeWebhookPayload(body as Record<string, unknown>);
    if (!mutation) {
      res.status(200).json({
        accepted: false,
        reason: 'Bukan mutasi kredit masuk (pendapatan), diabaikan.',
      });
      return;
    }

    const stored = readStoredMutations();
    const exists = stored.some((m) => m.refId === mutation.refId);
    if (!exists) {
      stored.unshift(mutation);
      writeStoredMutations(stored);
    }

    res.status(201).json({
      accepted: true,
      duplicate: exists,
      mutation,
    });
  });

  app.get('/api/ewallet/mutations', async (_req: Request, res: Response) => {
    const stored = readStoredMutations();
    const feedRaw = process.env.EWALLET_FEED_URL?.trim();
    const feedMutations: EWalletMutation[] = [];
    let feedConfigured = false;
    let feedError: string | null = null;

    if (feedRaw) {
      const safeUrl = validateSafeExternalUrl(feedRaw);
      if (safeUrl) {
        feedConfigured = true;
        try {
          const headers: Record<string, string> = {
            Accept: 'application/json',
          };
          if (process.env.EWALLET_API_KEY?.trim()) {
            headers.Authorization = `Bearer ${process.env.EWALLET_API_KEY.trim()}`;
          }
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);
          const response = await fetch(safeUrl.toString(), {
            headers,
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          if (response.ok) {
            const payload = await response.json();
            const items = Array.isArray(payload)
              ? payload
              : Array.isArray((payload as { data?: unknown[] }).data)
              ? (payload as { data: unknown[] }).data
              : Array.isArray((payload as { mutations?: unknown[] }).mutations)
              ? (payload as { mutations: unknown[] }).mutations
              : [];

            items.forEach((item) => {
              if (item && typeof item === 'object' && !Array.isArray(item)) {
                const normalized = normalizeWebhookPayload(item as Record<string, unknown>);
                if (normalized) {
                  feedMutations.push({ ...normalized, origin: 'feed' });
                }
              }
            });
          } else {
            feedError = `Gateway merespons HTTP ${response.status}`;
          }
        } catch {
          feedError = 'Gagal terhubung ke endpoint E-Wallet feed.';
        }
      } else {
        feedError = 'EWALLET_FEED_URL tidak valid (harus HTTPS publik).';
      }
    }

    const dedupMap = new Map<string, EWalletMutation>();
    [...feedMutations, ...stored].forEach((m) => {
      if (!dedupMap.has(m.refId)) {
        dedupMap.set(m.refId, m);
      }
    });

    res.json({
      mutations: Array.from(dedupMap.values()),
      feedConfigured,
      feedError,
      syncedAt: new Date().toISOString(),
    });
  });

  app.post('/api/ewallet/import-csv', (req: Request, res: Response) => {
    const body = req.body as { csvText?: unknown; defaultProvider?: unknown };
    if (typeof body?.csvText !== 'string' || !body.csvText.trim()) {
      res.status(400).json({ error: 'Konten CSV mutasi tidak boleh kosong.' });
      return;
    }

    if (body.csvText.length > 450_000) {
      res.status(413).json({ error: 'Ukuran file CSV terlalu besar (maks 450KB).' });
      return;
    }

    const defaultProvider = normalizeProvider(body.defaultProvider || 'QRIS');
    const parsed = parseEWalletCsv(body.csvText, defaultProvider);

    res.json({
      mutations: parsed.mutations,
      skippedDebits: parsed.skippedDebits,
      totalRows: parsed.totalRows,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KasKu Audit server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
