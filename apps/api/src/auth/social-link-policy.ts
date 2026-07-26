/**
 * Which social identities may be linked to / unlinked from an existing account,
 * and whether removing one would lock the member out.
 *
 * Kept as pure functions with no Nest/Mongo dependency so the policy — the part
 * that decides whether a member can still sign in tomorrow — is unit-testable
 * without a database.
 */

export const LINKABLE_SOCIAL_PROVIDERS = [
  'google',
  'facebook',
  'line',
  'telegram',
] as const;

export type LinkableSocialProvider = (typeof LINKABLE_SOCIAL_PROVIDERS)[number];

/** Providers whose credential arrives as a Firebase ID token. */
export const FIREBASE_SOCIAL_PROVIDERS = ['google', 'facebook'] as const;

export type FirebaseSocialProvider = (typeof FIREBASE_SOCIAL_PROVIDERS)[number];

/**
 * The `User` field each provider's identity is stored in.
 *
 * Google and Facebook both arrive through Firebase, and `id_firebase` holds
 * exactly ONE uid, so a member who registered with LINE cannot store a linked
 * Google uid there. Each Firebase-social identity therefore gets its own field,
 * mirroring the existing `id_line` / `id_telegram` shape.
 */
export const SOCIAL_IDENTITY_FIELDS = {
  google: 'id_google',
  facebook: 'id_facebook',
  line: 'id_line',
  telegram: 'id_telegram',
} as const satisfies Record<LinkableSocialProvider, string>;

export function isLinkableSocialProvider(
  value: string,
): value is LinkableSocialProvider {
  return (LINKABLE_SOCIAL_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Maps a Firebase `sign_in_provider` claim onto the provider we link.
 *
 * Anything else — phone, password, apple.com, twitter.com — returns null so the
 * link endpoint fails closed rather than filing an unexpected credential under
 * one of the two fields the sign-in path knows how to resolve.
 */
export function firebaseSocialProviderFromSignInProvider(
  signInProvider: string | undefined | null,
): FirebaseSocialProvider | null {
  if (signInProvider === 'google.com') return 'google';
  if (signInProvider === 'facebook.com') return 'facebook';
  return null;
}

/** The link field a Firebase social sign-in should be resolved against. */
export function firebaseSocialIdentityField(
  signInProvider: string | undefined | null,
): 'id_google' | 'id_facebook' | null {
  const provider = firebaseSocialProviderFromSignInProvider(signInProvider);
  return provider ? SOCIAL_IDENTITY_FIELDS[provider] : null;
}

/**
 * Synthetic `id_firebase` values minted by the logins that never touch Firebase
 * (`line_<userId>`, `telegram_<id>`, `minipay:<address>`).
 *
 * These are JWT-binding filler, NOT a credential: nobody can present them to
 * Firebase to sign in. Counting one as a usable sign-in method is what would
 * let the unlink guard wave through the removal of a member's only real way in.
 */
export function isSyntheticFirebaseId(idFirebase?: string | null): boolean {
  const value = idFirebase?.trim() ?? '';
  if (!value) return true;
  return (
    value.startsWith('line_') ||
    value.startsWith('telegram_') ||
    value.startsWith('minipay:')
  );
}

/** The `provider` string each Firebase-social credential is stored under. */
const PROVIDER_STRINGS: Record<FirebaseSocialProvider, readonly string[]> = {
  google: ['google.com', 'google'],
  facebook: ['facebook.com', 'facebook'],
};

export type SignInMethodSnapshot = {
  id_firebase?: string | null;
  provider?: string | null;
  verified_phone_e164?: string | null;
  id_google?: string | null;
  id_facebook?: string | null;
  id_line?: string | null;
  id_telegram?: string | null;
};

export type SignInMethod = 'firebase' | 'phone' | LinkableSocialProvider;

function hasValue(value?: string | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Every way this account can currently be signed into.
 *
 * - `firebase` — a real Firebase uid (Google/Facebook/Apple/email+password/…).
 *   `signInFirebase` resolves accounts by `id_firebase` first, so as long as the
 *   uid is real the original credential still works.
 * - `phone` — a Firebase-verified E.164 claim (`signInFirebase` resolves it via
 *   `findUserByPhone`).
 * - the linked social fields, each resolvable by its own lookup.
 */
export function listUsableSignInMethods(
  user: SignInMethodSnapshot,
): SignInMethod[] {
  const methods: SignInMethod[] = [];
  if (!isSyntheticFirebaseId(user.id_firebase)) methods.push('firebase');
  if (hasValue(user.verified_phone_e164)) methods.push('phone');
  for (const provider of LINKABLE_SOCIAL_PROVIDERS) {
    if (hasValue(user[SOCIAL_IDENTITY_FIELDS[provider]])) {
      methods.push(provider);
    }
  }
  return methods;
}

/**
 * True when the account's primary Firebase credential IS this provider.
 *
 * Such a link cannot be meaningfully removed: `signInFirebase` matches on
 * `id_firebase` before it looks at any link field, so clearing `id_google` on a
 * Google-registered account would report "unlinked" while Google sign-in kept
 * working. Refusing is the honest answer.
 */
export function isPrimarySignInProvider(
  user: SignInMethodSnapshot,
  provider: LinkableSocialProvider,
): boolean {
  if (provider !== 'google' && provider !== 'facebook') return false;
  if (isSyntheticFirebaseId(user.id_firebase)) return false;
  const stored = user.provider?.trim().toLowerCase() ?? '';
  return PROVIDER_STRINGS[provider].includes(stored);
}

export type UnlinkRefusalReason =
  'not-linked' | 'primary-method' | 'last-method';

/**
 * `reason` is present on BOTH branches on purpose: this package compiles with
 * `strictNullChecks: false`, which turns off narrowing on a boolean-literal
 * discriminant — `if (!decision.allowed)` would NOT give callers access to
 * `decision.reason`.
 */
export type UnlinkDecision =
  | { allowed: true; reason: null }
  | { allowed: false; reason: UnlinkRefusalReason };

/**
 * Decides whether `provider` may be unlinked.
 *
 * The "last method" rule is the one that matters: this is a wallet, so an
 * account with no remaining sign-in method is not an inconvenience, it is a
 * support ticket about real money.
 */
export function evaluateSocialUnlink(
  user: SignInMethodSnapshot,
  provider: LinkableSocialProvider,
): UnlinkDecision {
  if (!hasValue(user[SOCIAL_IDENTITY_FIELDS[provider]])) {
    return { allowed: false, reason: 'not-linked' };
  }
  if (isPrimarySignInProvider(user, provider)) {
    return { allowed: false, reason: 'primary-method' };
  }
  const remaining = listUsableSignInMethods(user).filter(
    (method) => method !== provider,
  );
  if (remaining.length === 0) {
    return { allowed: false, reason: 'last-method' };
  }
  return { allowed: true, reason: null };
}
