import {
  isPayoutCorrectionField,
  normalizePayoutCorrectionFields,
  PAYOUT_CORRECTION_FIELDS,
} from './payout-detail-correction';

describe('payout detail correction fields', () => {
  it('names exactly the snapshot fields a member may replace', () => {
    expect([...PAYOUT_CORRECTION_FIELDS]).toEqual([
      'account_number',
      'account_name',
      'bank_name',
    ]);
  });

  it('accepts only those field names', () => {
    expect(isPayoutCorrectionField('account_number')).toBe(true);
    expect(isPayoutCorrectionField(' amount ')).toBe(false);
    expect(isPayoutCorrectionField('status')).toBe(false);
  });

  it('normalises JSON arrays, comma-separated form values, and duplicates', () => {
    expect(
      normalizePayoutCorrectionFields([
        'account_number',
        'Account_Name',
        'account_number',
      ]),
    ).toEqual(['account_number', 'account_name']);
    expect(
      normalizePayoutCorrectionFields('account_number, bank_name, amount'),
    ).toEqual(['account_number', 'bank_name']);
  });

  it('drops empty or unknown input rather than inventing a field', () => {
    expect(normalizePayoutCorrectionFields(undefined)).toEqual([]);
    expect(normalizePayoutCorrectionFields('')).toEqual([]);
    expect(normalizePayoutCorrectionFields('amount_net')).toEqual([]);
  });
});
