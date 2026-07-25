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
});
