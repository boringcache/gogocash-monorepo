/**
 * Side-effect entry for Node `-r` / Dockerfile CMD preload.
 * Loads before Nest so HTTP auto-instrumentation patches correctly.
 * Uses console (not Nest Logger) so preload does not import Nest early.
 */
import {
  shutdownPostHogTracing,
  startPostHogTracing,
} from './tracing';

const enabled = startPostHogTracing();
if (enabled) {
  console.log('[PostHogTracing] OTLP tracing enabled');
} else {
  console.log(
    '[PostHogTracing] OTLP tracing disabled (POSTHOG_TRACING_ENABLED must be "true" and POSTHOG_KEY set)',
  );
}

const onShutdown = () => {
  void shutdownPostHogTracing().catch((error: unknown) => {
    console.warn(
      `[PostHogTracing] shutdown failed: ${
        error instanceof Error ? error.message : 'unknown'
      }`,
    );
  });
};

process.once('SIGTERM', onShutdown);
process.once('SIGINT', onShutdown);
