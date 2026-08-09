/**
 * Sign-in that works on both transports (Phase 0 of the Expo migration).
 *
 * BFF mode (today): NextAuth Credentials provider.
 * Direct mode: POST /admin/login, which sets the httpOnly refresh cookie and
 * returns a short-lived access token that goes straight into memory.
 *
 * Extracted from the form so the branch is unit-testable without rendering
 * React or standing up NextAuth.
 */

import { setAccessToken } from "@/lib/adminSession";

/** Mirrors ADMIN_ACCESS_TTL in apps/api/src/admin/session/admin-session.service.ts. */
export const ADMIN_ACCESS_TTL_SECONDS = 15 * 60;

export type SignInOutcome = { ok: boolean; error?: string };

export type NextAuthSignIn = (
  provider: string,
  options: Record<string, unknown>,
) => Promise<
  { ok?: boolean | undefined; error?: string | undefined } | undefined
>;

export type DirectLogin = (credentials: {
  email: string;
  password: string;
  rememberMe: boolean;
}) => Promise<{ token?: unknown } | undefined>;

const INVALID = "Invalid email or password";

export async function signInAdmin(params: {
  email: string;
  password: string;
  rememberMe: boolean;
  directApi: boolean;
  nextAuthSignIn: NextAuthSignIn;
  directLogin: DirectLogin;
}): Promise<SignInOutcome> {
  const { email, password, rememberMe, directApi } = params;

  if (!directApi) {
    const result = await params.nextAuthSignIn("credentials", {
      email,
      password,
      rememberMe: String(rememberMe),
      redirect: false,
    });
    if (result?.error) return { ok: false, error: INVALID };
    return result?.ok ? { ok: true } : { ok: false, error: INVALID };
  }

  // Direct mode. A thrown error here is an auth failure or a transport
  // failure; either way the operator gets the same message, because
  // distinguishing them would leak whether the address exists.
  let response: { token?: unknown } | undefined;
  try {
    response = await params.directLogin({ email, password, rememberMe });
  } catch {
    return { ok: false, error: INVALID };
  }

  const token = response?.token;
  if (typeof token !== "string" || !token) {
    // The API answered but without a usable token. Treat as failure rather
    // than storing a non-token and appearing signed in.
    return { ok: false, error: INVALID };
  }

  setAccessToken(token, ADMIN_ACCESS_TTL_SECONDS);
  return { ok: true };
}
