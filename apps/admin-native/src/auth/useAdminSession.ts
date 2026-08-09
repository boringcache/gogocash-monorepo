/**
 * Session state for the admin app shell.
 *
 * Deliberately holds only what the UI needs to route: whether a session exists,
 * and the signed-in identity. The access token is NEVER exposed through this
 * hook — it stays inside the api client, so there is exactly one code path that
 * can attach it and no component can accidentally log or prop-drill it.
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import { getSharedAdminApiClient } from "@admin/api/sharedClient";
import type { AdminApiClient } from "@admin/api/client";

export type AdminIdentity = { _id: string; role: string };

export type AdminSessionState =
  | { status: "loading" }
  | { status: "signed-out"; error?: string }
  | { status: "signed-in"; identity: AdminIdentity };

export type UseAdminSession = {
  state: AdminSessionState;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
};

type Deps = {
  /** Injected in tests; production resolves the memoised shared client. */
  getClient?: () => Promise<AdminApiClient>;
  /** Reads any persisted session on mount. */
  readIdentity?: () => Promise<AdminIdentity | null>;
};

export function useAdminSession(deps: Deps = {}): UseAdminSession {
  const getClient = deps.getClient ?? getSharedAdminApiClient;
  const [state, setState] = useState<AdminSessionState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const identity = deps.readIdentity ? await deps.readIdentity() : null;
        if (cancelled) return;
        setState(
          identity
            ? { status: "signed-in", identity }
            : { status: "signed-out" },
        );
      } catch {
        // A store that cannot be read is a signed-out app, not a crashed one.
        // On web the store deliberately throws — that path must land here.
        if (!cancelled) setState({ status: "signed-out" });
      }
    })();
    return () => {
      cancelled = true;
    };
    // deps.readIdentity is a stable injection point, not reactive state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setState({ status: "loading" });
      try {
        const client = await getClient();
        const session = await client.login(email, password);
        setState({
          status: "signed-in",
          identity: { _id: session._id, role: session.role },
        });
      } catch (error) {
        setState({
          status: "signed-out",
          // The API already collapses every credential failure to one message,
          // so surfacing it does not leak whether the account exists.
          error: error instanceof Error ? error.message : "Sign-in failed.",
        });
      }
    },
    [getClient],
  );

  const signOut = useCallback(async () => {
    try {
      const client = await getClient();
      await client.logout();
    } finally {
      // Sign-out must succeed locally even if resolving the client fails —
      // an operator who taps sign out must never be left holding a session.
      setState({ status: "signed-out" });
    }
  }, [getClient]);

  return useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut]);
}
