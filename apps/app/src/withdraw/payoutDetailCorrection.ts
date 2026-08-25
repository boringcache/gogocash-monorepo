export const AWAITING_PAYOUT_DETAILS_STATUS = "awaiting_payout_details";

export type AwaitingPayoutCorrection = {
  id: string;
  amountNet: number;
  currency: string;
  accountNumber: string;
  accountName: string;
  bankName: string;
  fields: string[];
  note: string;
};

export function isAwaitingPayoutDetailsStatus(value: unknown): boolean {
  return (
    String(value ?? "")
      .trim()
      .toLowerCase() === AWAITING_PAYOUT_DETAILS_STATUS
  );
}

export function selectAwaitingPayoutCorrections(
  payload: unknown,
): AwaitingPayoutCorrection[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return [];
  }
  const list = (payload as { withdrawList?: unknown }).withdrawList;
  if (!Array.isArray(list)) return [];
  const rows: AwaitingPayoutCorrection[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (!isAwaitingPayoutDetailsStatus(row.status)) continue;
    if (String(row.method ?? "").toLowerCase() !== "bank_transfer") continue;
    rows.push({
      id: String(row._id ?? ""),
      amountNet: Number(row.amount_net) || 0,
      currency: String(row.currency ?? "THB"),
      accountNumber: String(row.account_number ?? ""),
      accountName: String(row.account_name ?? ""),
      bankName: String(row.bank_name ?? ""),
      fields: Array.isArray(row.payout_correction_fields)
        ? row.payout_correction_fields.map(String)
        : [],
      note: String(row.payout_correction_note ?? "").trim(),
    });
  }
  return rows;
}
