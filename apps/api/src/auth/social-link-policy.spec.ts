import {
  evaluateSocialUnlink,
  firebaseSocialIdentityField,
  firebaseSocialProviderFromSignInProvider,
  isPrimarySignInProvider,
  isSyntheticFirebaseId,
  listUsableSignInMethods,
} from './social-link-policy';

describe('social-link-policy', () => {
  describe('firebaseSocialProviderFromSignInProvider', () => {
    it('given google.com > then it maps to google', () => {
      expect(firebaseSocialProviderFromSignInProvider('google.com')).toBe(
        'google',
      );
      expect(firebaseSocialIdentityField('google.com')).toBe('id_google');
    });

    it('given facebook.com > then it maps to facebook', () => {
      expect(firebaseSocialProviderFromSignInProvider('facebook.com')).toBe(
        'facebook',
      );
      expect(firebaseSocialIdentityField('facebook.com')).toBe('id_facebook');
    });

    // Fail closed: a phone/password/apple credential must never be filed under
    // one of the two fields the sign-in path resolves as a social link.
    it.each(['phone', 'password', 'apple.com', 'twitter.com', undefined, null])(
      'given %s > then there is no linkable provider',
      (signInProvider) => {
        expect(
          firebaseSocialProviderFromSignInProvider(signInProvider as string),
        ).toBeNull();
        expect(
          firebaseSocialIdentityField(signInProvider as string),
        ).toBeNull();
      },
    );
  });

  describe('isSyntheticFirebaseId', () => {
    // These are JWT-binding filler minted by logins that never touch Firebase.
    // Nobody can present one to Firebase, so none is a usable sign-in method.
    it.each(['line_U123', 'telegram_456', 'minipay:0xabc', '', '   '])(
      'given %s > then it is synthetic',
      (value) => {
        expect(isSyntheticFirebaseId(value)).toBe(true);
      },
    );

    it('given a real Firebase uid > then it is not synthetic', () => {
      expect(isSyntheticFirebaseId('7Xk2mQpLrS3tUv9wYz')).toBe(false);
    });

    it('given undefined > then it is synthetic', () => {
      expect(isSyntheticFirebaseId(undefined)).toBe(true);
    });
  });

  describe('listUsableSignInMethods', () => {
    it('given a LINE-registered account > then only line counts', () => {
      expect(
        listUsableSignInMethods({
          id_firebase: 'line_U123',
          provider: 'line',
          id_line: 'U123',
        }),
      ).toEqual(['line']);
    });

    it('given a Firebase account with a verified phone > then both count', () => {
      expect(
        listUsableSignInMethods({
          id_firebase: 'real-uid',
          provider: 'google.com',
          verified_phone_e164: '+66812345678',
        }),
      ).toEqual(['firebase', 'phone']);
    });

    it('given linked google + facebook on a telegram account > then all three count', () => {
      expect(
        listUsableSignInMethods({
          id_firebase: 'telegram_9',
          provider: 'telegram',
          id_telegram: '9',
          id_google: 'g-uid',
          id_facebook: 'f-uid',
        }),
      ).toEqual(['google', 'facebook', 'telegram']);
    });

    it('given empty-string identity fields > then they do not count', () => {
      expect(
        listUsableSignInMethods({
          id_firebase: '',
          id_line: '',
          id_telegram: '',
          verified_phone_e164: '',
        }),
      ).toEqual([]);
    });
  });

  describe('isPrimarySignInProvider', () => {
    it('given a Google-registered account > then google is primary', () => {
      expect(
        isPrimarySignInProvider(
          { id_firebase: 'real-uid', provider: 'google.com' },
          'google',
        ),
      ).toBe(true);
    });

    it('given a LINE-registered account with google linked > then google is not primary', () => {
      expect(
        isPrimarySignInProvider(
          { id_firebase: 'line_U1', provider: 'line', id_google: 'g' },
          'google',
        ),
      ).toBe(false);
    });

    // LINE/Telegram never occupy id_firebase with a real credential, so they are
    // never "primary" in the Firebase sense — the last-method rule covers them.
    it('given a LINE account > then line is not treated as primary', () => {
      expect(
        isPrimarySignInProvider(
          { id_firebase: 'line_U1', provider: 'line', id_line: 'U1' },
          'line',
        ),
      ).toBe(false);
    });
  });

  describe('evaluateSocialUnlink', () => {
    it('given the provider is not linked > then it reports not-linked', () => {
      expect(
        evaluateSocialUnlink({ id_firebase: 'real-uid' }, 'google'),
      ).toEqual({ allowed: false, reason: 'not-linked' });
    });

    // The lockout case this rule exists for: LINE is the ONLY way in, and
    // `id_firebase` is the synthetic `line_*` filler, not a credential.
    it('given LINE is the only sign-in method > then unlink is refused', () => {
      expect(
        evaluateSocialUnlink(
          { id_firebase: 'line_U123', provider: 'line', id_line: 'U123' },
          'line',
        ),
      ).toEqual({ allowed: false, reason: 'last-method' });
    });

    it('given a Google-registered account > then unlinking google is refused as primary', () => {
      expect(
        evaluateSocialUnlink(
          {
            id_firebase: 'real-uid',
            provider: 'google.com',
            id_google: 'real-uid',
            id_line: 'U1',
          },
          'google',
        ),
      ).toEqual({ allowed: false, reason: 'primary-method' });
    });

    it('given another method remains > then unlink is allowed', () => {
      expect(
        evaluateSocialUnlink(
          {
            id_firebase: 'line_U123',
            provider: 'line',
            id_line: 'U123',
            id_telegram: '77',
          },
          'telegram',
        ),
      ).toEqual({ allowed: true, reason: null });
    });

    it('given a verified phone remains > then unlinking the last social is allowed', () => {
      expect(
        evaluateSocialUnlink(
          {
            id_firebase: 'line_U123',
            provider: 'line',
            id_line: 'U123',
            verified_phone_e164: '+66812345678',
          },
          'line',
        ),
      ).toEqual({ allowed: true, reason: null });
    });
  });
});
