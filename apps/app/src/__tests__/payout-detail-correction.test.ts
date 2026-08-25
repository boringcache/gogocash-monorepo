import { describe, expect, it } from "vitest";

import {
  isAwaitingPayoutDetailsStatus,
  selectAwaitingPayoutCorrections,
} from "@mobile/withdraw/payoutDetailCorrection";

describe("selectAwaitingPayoutCorrections", () => {
  it("returns bank-transfer rows waiting on identifier correction", () => {
    const rows = selectAwaitingPayoutCorrections({
      withdrawList: [
        {
          _id: "w1",
          method: "bank_transfer",
          status: "awaiting_payout_details",
          account_number: "piriyatanaseth",
          account_name: "mr.kanapuchr",
          bank_name: "Krungthai",
          amount_net: 97.87,
          currency: "THB",
          payout_correction_fields: ["account_number"],
          payout_correction_note: "Use digits.",
        },
        {
          _id: "w2",
          method: "bank_transfer",
          status: "pending",
          account_number: "123",
        },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "w1",
      accountNumber: "piriyatanaseth",
      fields: ["account_number"],
      note: "Use digits.",
    });
  });

  it("ignores malformed payloads rather than throwing", () => {
    expect(selectAwaitingPayoutCorrections(null)).toEqual([]);
    expect(selectAwaitingPayoutCorrections({ withdrawList: [null] })).toEqual(
      [],
    );
  });
});

describe("isAwaitingPayoutDetailsStatus", () => {
  it("canonicalises padding and case", () => {
    expect(isAwaitingPayoutDetailsStatus("  Awaiting_Payout_Details ")).toBe(
      true,
    );
    expect(isAwaitingPayoutDetailsStatus("pending")).toBe(false);
  });
});
