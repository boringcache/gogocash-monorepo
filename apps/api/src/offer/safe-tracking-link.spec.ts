import { BadRequestException } from '@nestjs/common';
import { assertSafeTrackingLink } from './safe-tracking-link';

describe('assertSafeTrackingLink', () => {
  it('given an https url > returns the trimmed value', () => {
    expect(assertSafeTrackingLink('https://invol.co/aff_m?offer_id=1')).toBe(
      'https://invol.co/aff_m?offer_id=1',
    );
  });

  it('given an http url > returns the trimmed value', () => {
    expect(assertSafeTrackingLink('http://invol.co/aff_m?offer_id=1')).toBe(
      'http://invol.co/aff_m?offer_id=1',
    );
  });

  it('given surrounding whitespace > trims before validating', () => {
    expect(
      assertSafeTrackingLink('  https://invol.co/aff_m?offer_id=1  '),
    ).toBe('https://invol.co/aff_m?offer_id=1');
  });

  it('given a javascript: link > throws BadRequestException', () => {
    expect(() => assertSafeTrackingLink('javascript:alert(1)')).toThrow(
      BadRequestException,
    );
  });

  it('given a relative path > throws BadRequestException', () => {
    expect(() => assertSafeTrackingLink('/relative/path')).toThrow(
      BadRequestException,
    );
  });

  it('given an android intent url > throws BadRequestException', () => {
    expect(() =>
      assertSafeTrackingLink('intent://evil#Intent;scheme=http;end'),
    ).toThrow(BadRequestException);
  });

  it('given a url with embedded credentials > throws BadRequestException', () => {
    expect(() =>
      assertSafeTrackingLink('https://user:pw@invol.co/aff_m'),
    ).toThrow(BadRequestException);
  });

  it('given an empty or whitespace-only value > throws BadRequestException', () => {
    expect(() => assertSafeTrackingLink('')).toThrow(BadRequestException);
    expect(() => assertSafeTrackingLink('   ')).toThrow(BadRequestException);
  });

  it('given a custom field label > names it in the error message', () => {
    expect(() =>
      assertSafeTrackingLink('javascript:alert(1)', 'affiliate_tracking_link'),
    ).toThrow(/affiliate_tracking_link/);
  });
});
