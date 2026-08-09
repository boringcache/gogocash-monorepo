import type { AccountDataSource } from "@mobile/auth/routeGuard";
import { isCheckWithdrawResponse } from "@mobile/api/walletTypes";

const FIXTURE_WITHDRAW_FEE = 20;
/**
 * The GoGoCash minimum, in THB. Matches what the back office configures and
 * what a live wallet reports.
 *
 * This is not only the fixtures value — it is also the floor used whenever a
 * wallet response omits every minimum field, so it is the number a real
 * customer can be held to. It read 300 for a long time: six times the actual
 * floor, which would tell someone holding 85 THB they cannot withdraw at all
 * while the API would have accepted the request.
 *
 * The minimum applies to the GoGoCash leg alone. A MyCashback amount riding
 * along does not help an under-floor GoGoCash amount clear it.
 */
const FIXTURE_MIN_WITHDRAW = 50;

/**
 * Parity with API `resolveBaseWithdrawFee` for THB bank-transfer UI:
 * prefer global_withdraw_* when currency is THB, else lane fee_withdraw_thb.
 */
export function resolveWithdrawFeeAndMin(
  accountDataSource: AccountDataSource,
  walletData: unknown,
): { fee: number; min: number } {
  if (accountDataSource === "backend" && isCheckWithdrawResponse(walletData)) {
    const feeDoc = walletData.fee;
    const globalCurrency = (feeDoc?.global_withdraw_currency || "THB").toUpperCase();
    const useGlobal =
      typeof feeDoc?.global_withdraw_fee === "number" && globalCurrency === "THB";

    const fee = useGlobal
      ? feeDoc.global_withdraw_fee
      : (walletData.feeAmountTHB ??
        feeDoc?.fee_withdraw_thb ??
        FIXTURE_WITHDRAW_FEE);
    const min = useGlobal
      ? (feeDoc.global_minimum_withdraw ?? FIXTURE_MIN_WITHDRAW)
      : (feeDoc?.minimum_withdraw_thb ?? FIXTURE_MIN_WITHDRAW);

    return {
      fee: Number.isFinite(Number(fee)) ? Number(fee) : FIXTURE_WITHDRAW_FEE,
      min: Number.isFinite(Number(min)) ? Number(min) : FIXTURE_MIN_WITHDRAW,
    };
  }
  return { fee: FIXTURE_WITHDRAW_FEE, min: FIXTURE_MIN_WITHDRAW };
}
