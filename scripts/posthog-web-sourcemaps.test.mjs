import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(repoRoot, path), "utf8");

test("Railway web image strips maps without BuildKit secret mounts", () => {
  const dockerfile = read("apps/app/Dockerfile.web.railway");

  // Railway Metal rejects RUN --mount=type=secret at parse time.
  assert.doesNotMatch(dockerfile, /--mount=type=secret/);
  assert.doesNotMatch(
    dockerfile,
    /npm run export:web -w @gogocash\/mobile -- --source-maps/,
  );
  assert.match(dockerfile, /npm run export:web -w @gogocash\/mobile/);
  assert.match(dockerfile, /find .* -name '\*\.map' -delete/);
  assert.match(
    dockerfile,
    /COPY --from=build \/app\/apps\/app\/dist \/usr\/share\/nginx\/html/,
  );
  assert.doesNotMatch(dockerfile, /ARG POSTHOG_CLI_API_KEY/);
  assert.doesNotMatch(dockerfile, /ENV POSTHOG_CLI_API_KEY/);
});

test("Depot web image generates, injects, uploads, then removes exact source maps", () => {
  const dockerfile = read("apps/app/Dockerfile.web.depot");

  assert.match(
    dockerfile,
    /npm run export:web -w @gogocash\/mobile -- --source-maps/,
  );
  assert.match(
    dockerfile,
    /--mount=type=secret,id=POSTHOG_CLI_API_KEY/,
  );
  assert.match(
    dockerfile,
    /--mount=type=secret,id=POSTHOG_CLI_PROJECT_ID/,
  );
  assert.match(dockerfile, /@posthog\/cli@0\.7\.14 sourcemap inject/);
  assert.match(dockerfile, /@posthog\/cli@0\.7\.14 sourcemap upload/);
  assert.match(dockerfile, /--release-name gogocash-app-web/);
  assert.match(dockerfile, /--release-version "\$RAILWAY_GIT_COMMIT_SHA"/);
  assert.match(dockerfile, /find .* -name '\*\.map' -delete/);
  assert.match(
    dockerfile,
    /COPY --from=build \/app\/apps\/app\/dist \/usr\/share\/nginx\/html/,
  );
  assert.doesNotMatch(dockerfile, /ARG POSTHOG_CLI_API_KEY/);
  assert.doesNotMatch(dockerfile, /ENV POSTHOG_CLI_API_KEY/);

  const inject = dockerfile.indexOf("sourcemap inject");
  const upload = dockerfile.indexOf("sourcemap upload");
  const remove = dockerfile.indexOf("-name '*.map' -delete");
  const copy = dockerfile.indexOf("COPY --from=build");
  assert.ok(inject > -1 && inject < upload && upload < remove && remove < copy);
});

test("Depot passes PostHog credentials only as BuildKit secrets on deploy targets", () => {
  const bake = read("docker-bake.hcl");
  const workflow = read(".depot/workflows/images.yml");

  for (const target of ["app-web-preview", "app-web-production"]) {
    const start = bake.indexOf(`target "${target}"`);
    assert.notEqual(start, -1);
    const end = bake.indexOf("\ntarget ", start + 1);
    const block = bake.slice(start, end === -1 ? undefined : end);
    for (const id of [
      "POSTHOG_CLI_API_KEY",
      "POSTHOG_CLI_PROJECT_ID",
      "POSTHOG_CLI_HOST",
    ]) {
      assert.match(block, new RegExp(`type\\s*=\\s*"env"[\\s\\S]*id\\s*=\\s*"${id}"`));
    }
  }

  const cacheStart = bake.indexOf('target "app-web"');
  const cacheEnd = bake.indexOf("\ntarget ", cacheStart + 1);
  assert.doesNotMatch(bake.slice(cacheStart, cacheEnd), /POSTHOG_CLI_API_KEY/);

  assert.match(workflow, /POSTHOG_CLI_API_KEY:\s*\$\{\{\s*secrets\.POSTHOG_CLI_API_KEY\s*\}\}/);
  assert.match(workflow, /POSTHOG_CLI_PROJECT_ID:\s*\$\{\{\s*secrets\.POSTHOG_CLI_PROJECT_ID\s*\}\}/);
  assert.match(workflow, /POSTHOG_CLI_HOST:\s*\$\{\{\s*secrets\.POSTHOG_CLI_HOST\s*\}\}/);
  assert.match(workflow, /requested lane '\$requested' requires ref '\$requested'/);
  assert.doesNotMatch(workflow, /POSTHOG_CLI_API_KEY.*build-args/);
});

test("runbook pins the exact-artifact and provider-console acceptance boundary", () => {
  const runbook = read("docs/posthog-web-sourcemaps.md");

  assert.match(runbook, /exact injected GHCR image/i);
  assert.match(runbook, /Railway.*Docker Image/i);
  assert.match(runbook, /error_tracking:write/);
  assert.match(runbook, /organization:read/);
  assert.match(runbook, /symbol sets/i);
  assert.match(runbook, /chunkId/);
  assert.match(runbook, /must not be public/i);
});
