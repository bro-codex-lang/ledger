import { EMPTY_CLAIM, STATUS_LABELS } from '@/config/genlayer';

export function parseJson(value, fallback) {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value ?? fallback;
}

export function normalizeClaim(value) {
  const data = parseJson(value, EMPTY_CLAIM);
  return {
    ...EMPTY_CLAIM,
    ...data,
    claim_id: Number(data?.claim_id) || 0,
    round: Number(data?.round) || 0,
    verdict: data?.verdict && typeof data.verdict === 'object' ? data.verdict : {},
    final_verdict: data?.final_verdict && typeof data.final_verdict === 'object' ? data.final_verdict : {},
  };
}

export function normalizeClaims(value) {
  const data = parseJson(value, []);
  if (!Array.isArray(data)) return [];
  return data.map((item) => normalizeClaim(item));
}

export function shortAddress(address) {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function statusLabel(status) {
  return STATUS_LABELS[status] || status || 'Unknown';
}

export function verdictLabel(verdict) {
  if (verdict === 'supported') return 'Supported';
  if (verdict === 'contradicted') return 'Contradicted';
  if (verdict === 'mixed') return 'Mixed';
  if (verdict === 'unverifiable') return 'Unverifiable';
  return 'No verdict';
}

