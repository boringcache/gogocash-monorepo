import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updatePassword,
} from "firebase/auth";

import { FIREBASE_NOT_CONFIGURED_CODE } from "@mobile/auth/authSendErrorKind";
import { NO_CURRENT_USER_CODE } from "@mobile/auth/emailAuthErrorKind";
import { getClientAuth, isFirebaseConfigured } from "@mobile/auth/firebaseClient";

/**
 * Email/password sign-in via the Firebase JS SDK. Unlike phone OTP, no app
 * verifier is involved, so the SAME code path works on web and native RN.
 * Both functions return the Firebase ID token the backend exchange
 * (POST /auth/log-in) consumes — identical to the phone and social flows.
 *
 * The recovery helpers (reset + change) live here too: migrated users whose
 * password lived in the OLD system have no Firebase password credential, so a
 * self-service reset is their only way back in. The credential lives in
 * Firebase, so no API endpoint is involved.
 */

function assertConfigured(): void {
  if (!isFirebaseConfigured()) {
    throw Object.assign(new Error("Firebase is not configured"), {
      code: FIREBASE_NOT_CONFIGURED_CODE,
    });
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ idToken: string }> {
  assertConfigured();
  const credential = await signInWithEmailAndPassword(getClientAuth(), email, password);
  const idToken = await credential.user.getIdToken();
  return { idToken };
}

export async function registerWithEmail(
  email: string,
  password: string
): Promise<{ idToken: string }> {
  assertConfigured();
  const credential = await createUserWithEmailAndPassword(getClientAuth(), email, password);
  const idToken = await credential.user.getIdToken();
  return { idToken };
}

/**
 * Send a Firebase password-reset email. Works whether or not the account has a
 * password credential today — a migrated account with no credential still gets
 * a link that lets it set one, which is exactly the lockout escape hatch.
 * Callers must treat unknown-email rejections as success so this can never be
 * used to probe which emails have accounts (email-enumeration protection).
 */
export async function sendEmailPasswordReset(email: string): Promise<void> {
  assertConfigured();
  await sendPasswordResetEmail(getClientAuth(), email);
}

/**
 * True only when the current Firebase user actually has an email/password
 * credential to change. Phone- and social-only users (and any state where the
 * Firebase session isn't restored) return false, so the change-password
 * affordance stays hidden for them instead of failing on submit.
 */
export function hasEmailPasswordCredential(): boolean {
  if (!isFirebaseConfigured()) {
    return false;
  }
  const user = getClientAuth().currentUser;
  return Boolean(
    user?.providerData.some((provider) => provider.providerId === "password")
  );
}

/**
 * Update the signed-in Firebase user's password. Firebase throws
 * `auth/requires-recent-login` when the session is stale and
 * `auth/weak-password` for short passwords — both surface to the caller.
 */
export async function changeEmailPassword(newPassword: string): Promise<void> {
  assertConfigured();
  const user = getClientAuth().currentUser;
  if (!user) {
    throw Object.assign(new Error("No signed-in Firebase user"), {
      code: NO_CURRENT_USER_CODE,
    });
  }
  await updatePassword(user, newPassword);
}
