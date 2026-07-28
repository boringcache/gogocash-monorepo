import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { getSharedMobileApiClient } from "@mobile/api/sharedClient";
import type { MobileSession } from "@mobile/auth/session";
import { useAuthGuardSession } from "@mobile/auth/useAuthGuardSession";
import { useMobileSessionSnapshot } from "@mobile/auth/useMobileSessionSnapshot";
import { getMobileEnv } from "@mobile/config/env";
import {
  webQuestLeaderboardRows,
  webQuestMyRank,
} from "@mobile/design/webDesignParity";

import {
  QUEST_LEADERBOARD_TOP_N,
  mapMyQuestPointSumMonths,
  mapMyQuestRank,
  mapQuestLeaderboardRows,
  mapQuestScoring,
  mapQuestWindow,
  questLiveRankLeaderboardPayload,
  questLiveRankMyRankPayload,
  questLeaderboardEndpoint,
  questMyPointSumEndpoint,
  questMyRankEndpoint,
  questWindowEndpoint,
  type QuestLeaderboardRow,
  type QuestMyRankValues,
  type QuestPointSumMonth,
  type QuestScoring,
  type QuestWindow,
} from "./questRankMapper";

export {
  QUEST_LEADERBOARD_TOP_N,
  questLeaderboardEndpoint,
  questMyPointSumEndpoint,
  questMyRankEndpoint,
  questWindowEndpoint,
};
export type {
  QuestLeaderboardRow,
  QuestMyRankValues,
  QuestPointSumMonth,
  QuestScoring,
  QuestWindow,
};

export const QUEST_LIVE_REFRESH_INTERVAL_MS = 30_000;
const QUEST_LIVE_RESUME_MIN_AGE_MS = QUEST_LIVE_REFRESH_INTERVAL_MS;
export const questLiveRankEndpoint = "/point/quest-live-rank";

export function questLiveRefetchInterval(
  scoring: QuestScoring | null | undefined,
  active: boolean,
): number | false {
  return active &&
    scoring?.policy === "tracked_pending_v1" &&
    scoring.state === "live"
    ? QUEST_LIVE_REFRESH_INTERVAL_MS
    : false;
}

export function questLiveResumeRefetchAllowed(
  lastResumeAttemptAt: number,
  now: number,
  minimumAgeMs = QUEST_LIVE_RESUME_MIN_AGE_MS,
): boolean {
  if (lastResumeAttemptAt === 0) {
    return Number.isFinite(now) && now >= 0;
  }
  return (
    Number.isFinite(lastResumeAttemptAt) &&
    lastResumeAttemptAt > 0 &&
    Number.isFinite(now) &&
    now >= lastResumeAttemptAt &&
    now - lastResumeAttemptAt >= minimumAgeMs
  );
}

type QuestBaseClient = {
  get(path: string): Promise<unknown>;
};

export type QuestResourceStatus =
  "error" | "fixtures" | "loading" | "ready" | "signed-out";

export type QuestLiveQueryOptions = {
  active?: boolean;
  scoring?: QuestScoring | null;
};

type QuestRefreshState = {
  lastSuccessfulAt: number | null;
  refreshing: boolean;
  retry: () => Promise<void>;
  updateDelayed: boolean;
};

const idleRefreshState: QuestRefreshState = {
  lastSuccessfulAt: null,
  refreshing: false,
  retry: async () => undefined,
  updateDelayed: false,
};

// Design-mode (accountDataSource !== "backend") leaderboard fixture — the SAME rows the
// screen showed before, so preview/design builds are unchanged. In backend mode we never
// fall back to these fake rows (a fabricated leaderboard would be worse than an empty one).
export const fixtureQuestLeaderboardRows: QuestLeaderboardRow[] =
  webQuestLeaderboardRows.map((row) => ({
    key: row.name,
    name: row.name,
    points: row.points,
  }));

// Backend mode with no authed session / no data: honest zeros (mirrors prod's logged-out
// "0 points" behavior), never a fabricated rank.
export const signedOutMyQuestRank: QuestMyRankValues = {
  rankValue: "-",
  pointsValue: "0",
  spendingValue: "0",
  specialTasksValue: "0",
};

// Design-mode My Rank keeps the designed fixture values so preview builds look intact.
export const fixtureMyQuestRank: QuestMyRankValues = {
  rankValue: webQuestMyRank.rankValue,
  pointsValue: webQuestMyRank.pointsValue,
  spendingValue: webQuestMyRank.spendingValue,
  specialTasksValue: webQuestMyRank.specialTasksValue,
};

export function questWindowPath(): string {
  return questWindowEndpoint;
}

export function questLeaderboardPath(window: QuestWindow): string {
  return `${questLeaderboardEndpoint}/${window.startPath}/${window.endPath}`;
}

export function questMyRankPath(window: QuestWindow): string {
  return `${questMyRankEndpoint}/${window.startPath}/${window.endPath}`;
}

export function questLiveRankPath(window: QuestWindow): string {
  return `${questLiveRankEndpoint}/${window.startPath}/${window.endPath}`;
}

export function questLiveRankQueryKey(
  apiUrl: string,
  window: QuestWindow | null,
  sessionScope: string,
) {
  return [
    "quest-live-rank",
    apiUrl,
    window?.startPath ?? null,
    window?.endPath ?? null,
    sessionScope,
  ] as const;
}

/**
 * Private Quest queries must not run until the identity-bearing session
 * snapshot has hydrated. `useAuthGuardSession` can be ready synchronously on
 * web while this snapshot is still null, so treating that state as anonymous
 * would put My Rank data in a shared cache bucket.
 */
export function resolveQuestSessionScope(
  session: MobileSession | null | undefined,
): string | null {
  if (typeof session?._id === "string" && session._id.trim()) {
    return session._id.trim();
  }
  if (
    typeof session?.access_token === "string" &&
    session.access_token.trim()
  ) {
    const payload = session.access_token.split(".")[1];
    if (payload && typeof globalThis.atob === "function") {
      try {
        const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
        const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
        const claims = JSON.parse(globalThis.atob(padded)) as Record<
          string,
          unknown
        >;
        for (const claim of [
          claims.sub,
          claims.userId,
          claims.user_id,
          claims._id,
        ]) {
          if (typeof claim === "string" && claim.trim()) {
            // This unverified claim is only a local cache namespace. The API
            // still authenticates the bearer token and owns authorization.
            return `jwt-sub:${claim.trim()}`;
          }
        }
      } catch {
        // A malformed or opaque token cannot safely identify a private cache.
      }
    }
  }
  // Fail closed when no non-secret identity can be derived. The raw bearer
  // token must never enter React Query keys because cache/devtools metadata
  // can be inspected or serialized.
  return null;
}

export async function fetchQuestWindowPayload(
  client: QuestBaseClient,
): Promise<unknown> {
  return client.get(questWindowPath());
}

export async function fetchQuestLeaderboardPayload(
  client: QuestBaseClient,
  window: QuestWindow,
): Promise<unknown> {
  return client.get(questLeaderboardPath(window));
}

export async function fetchMyQuestRankPayload(
  client: QuestBaseClient,
  window: QuestWindow,
): Promise<unknown> {
  return client.get(questMyRankPath(window));
}

export async function fetchQuestLiveRankPayload(
  client: QuestBaseClient,
  window: QuestWindow,
): Promise<unknown> {
  return client.get(questLiveRankPath(window));
}

export function questMyPointSumPath(): string {
  return questMyPointSumEndpoint;
}

export async function fetchMyQuestPointSumPayload(
  client: QuestBaseClient,
): Promise<unknown> {
  return client.get(questMyPointSumPath());
}

export type QuestWindowResult = {
  status: QuestResourceStatus;
  window: QuestWindow | null;
};

export function useQuestWindow(
  options: Pick<QuestLiveQueryOptions, "active"> = {},
): QuestWindowResult {
  const env = useMemo(() => getMobileEnv(), []);
  const backend = env.accountDataSource === "backend";
  const query = useQuery<unknown, Error>({
    enabled: backend,
    queryFn: async () => {
      const client = await getSharedMobileApiClient(env.apiUrl);
      if (!client) throw new Error("Quest session store is unavailable.");
      return fetchQuestWindowPayload(client);
    },
    queryKey: ["quest-window", env.apiUrl, questWindowEndpoint],
    refetchOnMount: options.active ? "always" : undefined,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  useRefetchOnLiveResume(query, backend && Boolean(options.active));

  if (!backend) return { status: "fixtures", window: null };
  if (query.isPending) return { status: "loading", window: null };
  if (query.isError) return { status: "error", window: null };
  return { status: "ready", window: mapQuestWindow(query.data) };
}

export type QuestLeaderboardResult = {
  rows: QuestLeaderboardRow[];
  status: QuestResourceStatus;
  usesFixture: boolean;
} & QuestRefreshState;

export function useQuestLeaderboard(
  window: QuestWindow | null,
  options: QuestLiveQueryOptions = {},
): QuestLeaderboardResult {
  const env = useMemo(() => getMobileEnv(), []);
  const backend = env.accountDataSource === "backend";
  const auth = useAuthGuardSession();
  const session = useMobileSessionSnapshot();
  const sessionScope = resolveQuestSessionScope(session);
  const liveInterval = questLiveRefetchInterval(
    options.scoring,
    Boolean(options.active),
  );
  const liveBundlePolicy = Boolean(
    questLiveRefetchInterval(options.scoring, true),
  );
  const waitingForAuthenticatedSession =
    liveBundlePolicy && auth.ready && auth.isAuthed && sessionScope === null;
  const invalidAuthenticatedSession =
    waitingForAuthenticatedSession && session !== null;
  const useLiveBundle =
    liveBundlePolicy && auth.ready && auth.isAuthed && sessionScope !== null;
  const query = useQuery<unknown, Error>({
    enabled:
      backend &&
      !!window &&
      (!liveBundlePolicy || auth.ready) &&
      !waitingForAuthenticatedSession,
    queryFn: async () => {
      const client = await getSharedMobileApiClient(env.apiUrl);
      if (!client) throw new Error("Quest session store is unavailable.");
      return useLiveBundle
        ? fetchQuestLiveRankPayload(client, window as QuestWindow)
        : fetchQuestLeaderboardPayload(client, window as QuestWindow);
    },
    queryKey: useLiveBundle
      ? questLiveRankQueryKey(
          env.apiUrl,
          window,
          sessionScope ?? "session-pending",
        )
      : [
          "quest-leaderboard",
          env.apiUrl,
          window?.startPath ?? null,
          window?.endPath ?? null,
        ],
    refetchInterval: liveInterval,
    refetchIntervalInBackground: false,
    refetchOnMount: liveInterval ? false : undefined,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: liveInterval ? 0 : undefined,
  });
  useRefetchOnLiveResume(
    query,
    backend &&
      Boolean(window) &&
      auth.ready &&
      !waitingForAuthenticatedSession &&
      Boolean(liveInterval),
    QUEST_LIVE_RESUME_MIN_AGE_MS,
  );

  if (!backend) {
    return {
      ...idleRefreshState,
      rows: fixtureQuestLeaderboardRows,
      status: "fixtures",
      usesFixture: true,
    };
  }
  if (invalidAuthenticatedSession) {
    return {
      ...idleRefreshState,
      rows: [],
      status: "error",
      usesFixture: false,
    };
  }
  const refresh = refreshState(query);
  if (!window || (query.isPending && query.data === undefined)) {
    return {
      ...refresh,
      rows: [],
      status: "loading",
      usesFixture: false,
    };
  }
  if (query.isError && query.data === undefined) {
    return {
      ...refresh,
      rows: [],
      status: "error",
      usesFixture: false,
    };
  }
  return {
    ...refresh,
    rows: mapQuestLeaderboardRows(
      useLiveBundle ? questLiveRankLeaderboardPayload(query.data) : query.data,
    ),
    status: "ready",
    usesFixture: false,
  };
}

export type MyQuestRankResult = {
  data: QuestMyRankValues;
  scoring: QuestScoring | null;
  status: QuestResourceStatus;
} & QuestRefreshState;

export function useMyQuestRank(
  window: QuestWindow | null,
  options: QuestLiveQueryOptions = {},
): MyQuestRankResult {
  const env = useMemo(() => getMobileEnv(), []);
  const backend = env.accountDataSource === "backend";
  const auth = useAuthGuardSession();
  const session = useMobileSessionSnapshot();
  const sessionScope = resolveQuestSessionScope(session);
  const liveBundlePolicy = Boolean(
    questLiveRefetchInterval(options.scoring, true),
  );
  const waitingForAuthenticatedSession =
    auth.ready && auth.isAuthed && sessionScope === null;
  const invalidAuthenticatedSession =
    waitingForAuthenticatedSession && session !== null;
  const useLiveBundle =
    liveBundlePolicy && auth.ready && auth.isAuthed && sessionScope !== null;
  const query = useQuery<unknown, Error>({
    enabled:
      backend &&
      !!window &&
      auth.ready &&
      auth.isAuthed &&
      !waitingForAuthenticatedSession,
    queryFn: async () => {
      const client = await getSharedMobileApiClient(env.apiUrl);
      if (!client) throw new Error("Quest session store is unavailable.");
      return useLiveBundle
        ? fetchQuestLiveRankPayload(client, window as QuestWindow)
        : fetchMyQuestRankPayload(client, window as QuestWindow);
    },
    queryKey: useLiveBundle
      ? questLiveRankQueryKey(
          env.apiUrl,
          window,
          sessionScope ?? "session-pending",
        )
      : [
          "quest-my-rank",
          env.apiUrl,
          window?.startPath ?? null,
          window?.endPath ?? null,
          sessionScope ?? "session-pending",
        ],
    refetchInterval: (queryState) =>
      useLiveBundle
        ? false
        : questLiveRefetchInterval(
            options.scoring ?? mapQuestScoring(queryState.state.data),
            Boolean(options.active),
          ),
    refetchIntervalInBackground: false,
    refetchOnMount: liveBundlePolicy ? false : undefined,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: liveBundlePolicy ? 0 : undefined,
  });
  const scoring = options.scoring ?? mapQuestScoring(query.data);
  const liveInterval = questLiveRefetchInterval(
    scoring,
    Boolean(options.active),
  );
  useRefetchOnLiveResume(
    query,
    !useLiveBundle &&
      backend &&
      Boolean(window) &&
      auth.ready &&
      auth.isAuthed &&
      !waitingForAuthenticatedSession &&
      Boolean(liveInterval),
    QUEST_LIVE_RESUME_MIN_AGE_MS,
  );
  const refresh = refreshState(query);

  if (!backend) {
    return {
      ...idleRefreshState,
      data: fixtureMyQuestRank,
      scoring: null,
      status: "fixtures",
    };
  }
  if (!auth.ready) {
    return {
      ...refresh,
      data: signedOutMyQuestRank,
      scoring,
      status: "loading",
    };
  }
  if (!auth.isAuthed) {
    return {
      ...idleRefreshState,
      data: signedOutMyQuestRank,
      scoring: null,
      status: "signed-out",
    };
  }
  if (invalidAuthenticatedSession) {
    return {
      ...idleRefreshState,
      data: signedOutMyQuestRank,
      scoring,
      status: "error",
    };
  }
  if (!window || (query.isPending && query.data === undefined)) {
    return {
      ...refresh,
      data: signedOutMyQuestRank,
      scoring,
      status: "loading",
    };
  }
  if (query.isError && query.data === undefined) {
    return {
      ...refresh,
      data: signedOutMyQuestRank,
      scoring,
      status: "error",
    };
  }
  return {
    ...refresh,
    data:
      mapMyQuestRank(
        useLiveBundle ? questLiveRankMyRankPayload(query.data) : query.data,
      ) ?? signedOutMyQuestRank,
    scoring,
    status: "ready",
  };
}

export type MyQuestPointSumResult = {
  rows: QuestPointSumMonth[];
  status: QuestResourceStatus;
};

/**
 * Per-quest-window point totals for the signed-in user. Never fabricates bars —
 * fixtures / signed-out / error return an empty list so history can show an
 * honest empty state instead of another shopper's numbers.
 */
export function useMyQuestPointSumMonths(): MyQuestPointSumResult {
  const env = useMemo(() => getMobileEnv(), []);
  const backend = env.accountDataSource === "backend";
  const auth = useAuthGuardSession();
  const session = useMobileSessionSnapshot();
  const sessionScope = resolveQuestSessionScope(session);
  const waitingForAuthenticatedSession =
    auth.ready && auth.isAuthed && sessionScope === null;
  const invalidAuthenticatedSession =
    waitingForAuthenticatedSession && session !== null;
  const query = useQuery<unknown, Error>({
    enabled:
      backend && auth.ready && auth.isAuthed && !waitingForAuthenticatedSession,
    queryFn: async () => {
      const client = await getSharedMobileApiClient(env.apiUrl);
      if (!client) throw new Error("Quest session store is unavailable.");
      return fetchMyQuestPointSumPayload(client);
    },
    queryKey: [
      "quest-my-point-sum",
      env.apiUrl,
      sessionScope ?? "session-pending",
    ],
    retry: false,
  });

  if (!backend) return { rows: [], status: "fixtures" };
  if (!auth.ready || (waitingForAuthenticatedSession && session === null)) {
    return { rows: [], status: "loading" };
  }
  if (!auth.isAuthed) return { rows: [], status: "signed-out" };
  if (invalidAuthenticatedSession) return { rows: [], status: "error" };
  if (query.isPending) return { rows: [], status: "loading" };
  if (query.isError) return { rows: [], status: "error" };
  return {
    rows: mapMyQuestPointSumMonths(query.data),
    status: "ready",
  };
}

type QueryRefreshShape = {
  data: unknown;
  dataUpdatedAt: number;
  errorUpdatedAt: number;
  isError: boolean;
  isFetching: boolean;
  isPending: boolean;
  refetch: () => Promise<unknown>;
};

function refreshState(query: QueryRefreshShape): QuestRefreshState {
  return {
    lastSuccessfulAt: query.dataUpdatedAt > 0 ? query.dataUpdatedAt : null,
    refreshing:
      query.data !== undefined && query.isFetching && !query.isPending,
    retry: async () => {
      await query.refetch();
    },
    updateDelayed: query.data !== undefined && query.isError,
  };
}

/**
 * A focused Quest query already fetches on first mount. On a later hidden →
 * visible transition, refresh immediately even when the cached value is fresh
 * or the previous request failed. The cooldown applies only between
 * resume-triggered attempts, so focus thrashing cannot create an unbounded
 * request loop. Toggling active also resets React Query's interval from the
 * resume point.
 */
function useRefetchOnLiveResume(
  query: QueryRefreshShape,
  live: boolean,
  minimumAgeMs = 1_000,
): void {
  const wasLiveRef = useRef(false);
  const lastResumeAttemptAtRef = useRef(0);

  useEffect(() => {
    const resumed = live && !wasLiveRef.current;
    wasLiveRef.current = live;
    const now = Date.now();
    if (
      resumed &&
      questLiveResumeRefetchAllowed(
        lastResumeAttemptAtRef.current,
        now,
        minimumAgeMs,
      ) &&
      !query.isFetching
    ) {
      lastResumeAttemptAtRef.current = now;
      void query.refetch();
    }
  }, [live, minimumAgeMs, query.isFetching, query.refetch]);
}
