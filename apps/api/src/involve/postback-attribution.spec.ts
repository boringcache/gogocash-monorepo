import {
  applyAttributionQuarantine,
  QUARANTINE_STATUS,
  UNATTRIBUTED_LINK_REASON,
  UNMATCHED_ATTRIBUTION_REASON,
} from './postback-attribution';

describe('applyAttributionQuarantine', () => {
  const approved = {
    conversion_id: 999,
    conversion_status: 'approved',
    payout: 5000,
    raw: { source: 'involve_postback' },
  };

  it('given a matched mint > returns the payload unchanged', () => {
    const result = applyAttributionQuarantine(approved, true);
    expect(result).toEqual(approved);
  });

  it('given no matched mint > forces the quarantined status', () => {
    const result = applyAttributionQuarantine(approved, false);
    expect(result.conversion_status).toBe(QUARANTINE_STATUS);
  });

  it('given no matched mint > flags the row with a reason', () => {
    const result = applyAttributionQuarantine(approved, false);
    expect(result.flagged).toBe(true);
    expect(result.flag_reason).toBe(UNMATCHED_ATTRIBUTION_REASON);
  });

  it('given no matched mint > preserves the original status for ops review', () => {
    const result = applyAttributionQuarantine(approved, false);
    expect(
      (result.raw as Record<string, unknown>).original_conversion_status,
    ).toBe('approved');
  });

  it('given no matched mint > does not mutate the input payload', () => {
    applyAttributionQuarantine(approved, false);
    expect(approved.conversion_status).toBe('approved');
  });

  it('given a quarantined row > never reports the approved status any balance query matches', () => {
    const result = applyAttributionQuarantine(approved, false);
    expect(result.conversion_status).not.toBe('approved');
  });

  it('given no parsable user > labels it as an unattributed link, not a mismatch', () => {
    const result = applyAttributionQuarantine(
      approved,
      false,
      UNATTRIBUTED_LINK_REASON,
    );
    expect(result.flag_reason).toBe('unattributed_manual_link');
    expect(result.conversion_status).toBe(QUARANTINE_STATUS);
  });

  describe('flag_reason precedence (seam with the mapper-set reasons)', () => {
    it('given an incoming payload already flagged amount_out_of_range > the quarantine reason wins but the original is preserved', () => {
      const outOfRange = {
        ...approved,
        flagged: true,
        flag_reason: 'amount_out_of_range',
      };
      const result = applyAttributionQuarantine(outOfRange, false);
      expect(result.flag_reason).toBe(UNMATCHED_ATTRIBUTION_REASON);
      expect((result.raw as Record<string, unknown>).original_flag_reason).toBe(
        'amount_out_of_range',
      );
    });

    it('given an incoming payload already flagged missing_merchant_id > the quarantine reason wins but the original is preserved', () => {
      const missingMerchant = {
        ...approved,
        flagged: true,
        flag_reason: 'missing_merchant_id',
      };
      const result = applyAttributionQuarantine(missingMerchant, false);
      expect(result.flag_reason).toBe(UNMATCHED_ATTRIBUTION_REASON);
      expect((result.raw as Record<string, unknown>).original_flag_reason).toBe(
        'missing_merchant_id',
      );
    });

    it('given an incoming payload with no prior flag_reason > raw gains no original_flag_reason key at all', () => {
      const result = applyAttributionQuarantine(approved, false);
      expect(
        Object.prototype.hasOwnProperty.call(
          result.raw as Record<string, unknown>,
          'original_flag_reason',
        ),
      ).toBe(false);
    });

    it('given a matched mint carrying a prior flag_reason > the payload (and its reason) pass through unchanged', () => {
      const outOfRange = {
        ...approved,
        flagged: true,
        flag_reason: 'amount_out_of_range',
      };
      const result = applyAttributionQuarantine(outOfRange, true);
      expect(result).toEqual(outOfRange);
      expect(result.flag_reason).toBe('amount_out_of_range');
    });
  });
});
