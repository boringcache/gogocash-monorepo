/**
 * #2065 — durable shadow histogram for payout identifier validation.
 *
 * Railway deploy logs do not retain a 7-day window, so the Gate 1 quiet
 * certificate cannot come from `withdraw_payout_identifier_rejected` lines.
 * This store counts field+reason only. It never stores the identifier value.
 *
 * Does not flip WITHDRAW_PAYOUT_VALIDATION=enforce.
 */

import type {
  PayoutIdentifierField,
  PayoutIdentifierReason,
} from '@gogocash/contracts';

export const PAYOUT_SHADOW_COLLECTION = 'withdraw_payout_identifier_rejections';
export const PAYOUT_SHADOW_TTL_MS = 90 * 24 * 60 * 60_000;

export type PayoutShadowRejectionHit = {
  dto: string;
  field: PayoutIdentifierField;
  reason: PayoutIdentifierReason;
};

export type PayoutShadowHistogramRow = {
  field: PayoutIdentifierField;
  reason: PayoutIdentifierReason;
  count: number;
};

export interface PayoutShadowHistogramStore {
  record(hit: PayoutShadowRejectionHit, at?: Date): void | Promise<void>;
}

const ALLOWED_FIELDS: ReadonlySet<string> = new Set([
  'account_name',
  'bank_name',
  'account_number',
  'bank_code',
]);

const ALLOWED_REASONS: ReadonlySet<string> = new Set([
  'empty',
  'too_long',
  'control_char',
  'not_digits',
  'account_number_length',
  'promptpay_length',
  'bank_code_shape',
]);

const ALLOWED_DTOS: ReadonlySet<string> = new Set([
  'CreateWithdrawDto',
  'CreateWithdrawMethod',
]);

export function utcDay(at: Date): string {
  return at.toISOString().slice(0, 10);
}

export function isPersistableShadowHit(hit: PayoutShadowRejectionHit): boolean {
  return (
    ALLOWED_FIELDS.has(hit.field) &&
    ALLOWED_REASONS.has(hit.reason) &&
    ALLOWED_DTOS.has(hit.dto)
  );
}

export function shadowRejectionKey(
  day: string,
  hit: PayoutShadowRejectionHit,
): string {
  return `${day}::${hit.dto}::${hit.field}::${hit.reason}`;
}

let processStore: PayoutShadowHistogramStore | undefined;

export function setPayoutShadowHistogramStore(
  store: PayoutShadowHistogramStore | undefined,
): void {
  processStore = store;
}

export function payoutShadowHistogramStore():
  PayoutShadowHistogramStore | undefined {
  return processStore;
}

export class MemoryPayoutShadowHistogramStore implements PayoutShadowHistogramStore {
  constructor(readonly counts = new Map<string, number>()) {}

  record(hit: PayoutShadowRejectionHit, at: Date = new Date()): void {
    if (!isPersistableShadowHit(hit)) return;
    const key = shadowRejectionKey(utcDay(at), hit);
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
  }

  histogram(): PayoutShadowHistogramRow[] {
    const byPair = new Map<string, PayoutShadowHistogramRow>();
    for (const [key, count] of this.counts) {
      const parts = key.split('::');
      const field = parts[2] as PayoutIdentifierField;
      const reason = parts[3] as PayoutIdentifierReason;
      const pair = `${field}::${reason}`;
      const existing = byPair.get(pair);
      if (existing) existing.count += count;
      else byPair.set(pair, { field, reason, count });
    }
    return [...byPair.values()].sort(
      (a, b) => b.count - a.count || a.field.localeCompare(b.field),
    );
  }
}
