import { EWalletMutation } from '../types/finance';
import { getLocalDateTimeString } from './formatters';

function normalizeProvider(raw?: string): string {
  const text = (raw || '').trim();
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

function parsePositiveAmount(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 0;
  const withoutDecimal = cleaned.replace(/[.,]\d{2}$/, '');
  const digits = withoutDecimal.replace(/[^0-9]/g, '');
  const num = parseInt(digits, 10);
  return Number.isFinite(num) && num > 0 ? num : 0;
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
  if (!cleaned) return getLocalDateTimeString();

  const idMatch = cleaned.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/
  );
  if (idMatch) {
    const day = parseInt(idMatch[1], 10);
    const month = parseInt(idMatch[2], 10) - 1;
    const year = parseInt(idMatch[3], 10);
    const hour = idMatch[4] ? parseInt(idMatch[4], 10) : 12;
    const minute = idMatch[5] ? parseInt(idMatch[5], 10) : 0;
    const d = new Date(year, month, day, hour, minute);
    if (!Number.isNaN(d.getTime())) {
      return getLocalDateTimeString(d);
    }
  }

  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime())
    ? getLocalDateTimeString()
    : getLocalDateTimeString(parsed);
}

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function parseEWalletCsvClient(
  csvText: string,
  defaultProvider = 'QRIS'
): {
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
      : (sampleLine.match(/\t/g)?.length ?? 0) >
        (sampleLine.match(/,/g)?.length ?? 0)
      ? '\t'
      : ',';

  const firstCells = splitCsvLine(lines[0], delimiter).map((c) => c.toLowerCase());
  const hasHeader = firstCells.some((c) =>
    /(tanggal|date|waktu|time|keterangan|desc|nominal|amount|kredit|credit|masuk|tipe|type|mutasi|provider|wallet)/.test(
      c
    )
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
      else if (/(keterangan|uraian|desc|catatan|note|merchant)/.test(col))
        descIdx = idx;
      else if (/(kredit|credit|masuk|inflow)/.test(col)) creditIdx = idx;
      else if (/(debit|keluar|outflow)/.test(col)) debitIdx = idx;
      else if (/(nominal|jumlah|amount|total|nilai)/.test(col)) amountIdx = idx;
      else if (/(tipe|jenis|type|mutasi|dk|arah)/.test(col)) typeIdx = idx;
      else if (/(provider|wallet|sumber|channel|aplikasi)/.test(col))
        providerIdx = idx;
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
      (debitIdx >= 0 &&
        parsePositiveAmount(cols[debitIdx] || '') > 0 &&
        parsePositiveAmount(cols[creditIdx] || '') === 0);

    const rawAmount =
      creditIdx >= 0
        ? cols[creditIdx] || ''
        : cols[amountIdx] ?? cols[cols.length - 1] ?? '';

    if (rawAmount.trim().startsWith('-') || isExplicitDebit) {
      skippedDebits += 1;
      return;
    }

    const amount = parsePositiveAmount(rawAmount);
    if (amount <= 0 || amount > 1_000_000_000_000) return;

    const timestamp = parseCsvDateTime(cols[dateIdx] || '');
    const provider = normalizeProvider(
      providerIdx >= 0 ? cols[providerIdx] : defaultProvider
    );
    const description =
      (cols[descIdx] || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 160) ||
      `Mutasi Masuk ${provider}`;
    const rawRef = refIdx >= 0 ? (cols[refIdx] || '').trim() : '';
    const refId =
      rawRef.slice(0, 80) ||
      `CSV-${simpleHash(`${timestamp}|${provider}|${amount}|${description}|${index}`)}`;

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
