import type { CheckWithdrawResponse } from "@mobile/api/walletTypes";

export type WithdrawMethodRecord = {
  _id: string;
  account_name: string;
  account_no: number | string;
  bank_name: string;
  bank_code?: string;
  is_default?: boolean;
};

export type CreateWithdrawMethodRequest = {
  account_no: string;
  account_name: string;
  bank_name: string;
  bank_code: string;
  is_default: boolean;
};

export type CreateWithdrawMethodResponse = {
  message: string;
  data: WithdrawMethodRecord;
  status: string;
};

export type WithdrawBankTransferRequest = {
  accountName: string;
  accountNumber: string;
  amountNet: number;
  bankName: string;
  currency?: "THB" | "USD";
  couponCode?: string;
};

/** MiniPay manual Celo payout currencies (#951). */
export const MANUAL_WITHDRAW_CURRENCIES = ["USDT", "USDC", "cUSD"] as const;
export type ManualWithdrawCurrency = (typeof MANUAL_WITHDRAW_CURRENCIES)[number];

export type ManualWithdrawRequest = {
  address: string;
  amount: number;
  currency: ManualWithdrawCurrency;
};

export function isManualWithdrawCurrency(
  value: string,
): value is ManualWithdrawCurrency {
  return (MANUAL_WITHDRAW_CURRENCIES as readonly string[]).includes(value);
}

export type WithdrawFeePreviewResponse = {
  available_balance: number;
  min_withdraw: number;
  base_fee: number;
  discount: number;
  final_fee: number;
  you_will_receive: number;
  remaining_cashback: number;
  currency: string;
  coupon?: { code: string; name: string; id?: string };
};

export type WithdrawBankTransferRecord = {
  _id: string;
  status: string;
};

export type WithdrawBankTransferResponse =
  | WithdrawBankTransferRecord
  | {
      message: string;
      data: WithdrawBankTransferRecord;
      status: "success";
      reused: boolean;
    };

export type WithdrawBaseClient = {
  get<TResponse = unknown>(path: string): Promise<TResponse>;
  patch<TResponse = unknown>(
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<TResponse>;
  post<TResponse = unknown>(
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<TResponse>;
};

// Wired by CustomerMoneyActionScreen in backend mode. Real Nest paths:
// POST /withdraw/check, GET /withdraw/methods-list, POST /withdraw/bank-transfer.
export function createWithdrawApi(client: WithdrawBaseClient) {
  return {
    checkBalance() {
      return client.post<CheckWithdrawResponse>("/withdraw/check");
    },
    listMethods() {
      return client.get<WithdrawMethodRecord[]>("/withdraw/methods-list");
    },
    createMethod(body: CreateWithdrawMethodRequest) {
      return client.post<CreateWithdrawMethodResponse>(
        "/withdraw/methods",
        body,
      );
    },
    updateMethod(id: string, body: Partial<CreateWithdrawMethodRequest>) {
      return client.patch<CreateWithdrawMethodResponse>(
        `/withdraw/methods/${id}`,
        body,
      );
    },
    previewFee(body: {
      amount: number;
      currency?: "THB" | "USD";
      method?: string;
      couponCode?: string;
    }) {
      return client.post<WithdrawFeePreviewResponse>("/withdraw/preview-fee", {
        amount: body.amount,
        currency: body.currency ?? "THB",
        method: body.method ?? "bank_transfer",
        ...(body.couponCode?.trim()
          ? { coupon_code: body.couponCode.trim().toUpperCase() }
          : {}),
      });
    },
    async submitBankTransfer(
      request: WithdrawBankTransferRequest,
      idempotencyKey: string,
    ) {
      if (!idempotencyKey) {
        throw new Error("submitBankTransfer requires an Idempotency-Key");
      }

      const accountName = request.accountName.trim();
      const accountNumber = request.accountNumber.trim();
      const bankName = request.bankName.trim();
      if (!accountName || !accountNumber || !bankName) {
        throw new Error(
          "submitBankTransfer requires account name, number, and bank",
        );
      }
      if (!(request.amountNet > 0)) {
        throw new Error("submitBankTransfer requires a positive amount");
      }

      return client.post<WithdrawBankTransferResponse>(
        "/withdraw/bank-transfer",
        {
          account_name: accountName,
          account_number: accountNumber,
          amount_net: request.amountNet,
          amount_total: request.amountNet,
          bank_name: bankName,
          conversion_ids: [],
          currency: request.currency ?? "THB",
          percent_fee: 0,
          ...(request.couponCode?.trim()
            ? { coupon_code: request.couponCode.trim().toUpperCase() }
            : {}),
        },
        {
          "Idempotency-Key": idempotencyKey,
        },
      );
    },
    /**
     * MiniPay manual withdraw — admin sends USDT/USDC/cUSD on Celo, then
     * marks paid with the TXID. No Idempotency-Key on this Nest route today.
     */
    async requestManual(request: ManualWithdrawRequest) {
      const address = request.address.trim();
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
        throw new Error("requestManual requires a valid EVM address");
      }
      if (!isManualWithdrawCurrency(request.currency)) {
        throw new Error("requestManual requires USDT, USDC, or cUSD");
      }
      if (!(request.amount > 0)) {
        throw new Error("requestManual requires a positive amount");
      }

      const response = await client.post<{
        success?: boolean;
        data?: WithdrawBankTransferRecord;
      } & WithdrawBankTransferRecord>("/withdraw/request-manual", {
        address,
        amount: request.amount,
        currency: request.currency,
      });

      // Nest returns `{ success: true, data: record }`. Normalize to the same
      // confirmation envelope bank-transfer callers already understand.
      if (
        response &&
        typeof response === "object" &&
        response.data &&
        typeof response.data === "object"
      ) {
        return {
          status: "success" as const,
          data: response.data,
          reused: false as const,
        };
      }

      return response as WithdrawBankTransferResponse;
    },
  };
}
