// Contract: railway-acceptance staging custom-domain probe is opt-in.
//
// Preview/production smokes must not ping api-staging by default — that noise
// masked real env pairing and implied staging DNS was part of every gate.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const script = readFileSync(
  resolve(repoRoot, "scripts/railway-acceptance.sh"),
  "utf8",
);

test("railway-acceptance > STAGING_API_URL defaults empty (opt-in probe)", () => {
  assert.match(
    script,
    /STAGING_API_URL="\$\{STAGING_API_URL:-\}"/,
    "STAGING_API_URL must default empty so preview/prod smokes skip staging DNS",
  );
  assert.doesNotMatch(
    script,
    /STAGING_API_URL="\$\{STAGING_API_URL:-https:\/\/api-staging\.gogocash\.co\}"/,
    "must not hard-default to api-staging",
  );
});

test("railway-acceptance > staging probe gated on non-empty STAGING_API_URL", () => {
  assert.match(
    script,
    /if \[ -n "\$STAGING_API_URL" \]; then/,
    "staging custom-domain checks must run only when STAGING_API_URL is set",
  );
});

test("railway-acceptance > legacy web/admin aliases must 308 while API stays directly available", () => {
  assert.match(script, /check_legacy_redirect/);
  assert.match(
    script,
    /\[ "\$status" = "308" \] && \[ "\$redirect" = "\$expected" \]/,
    "legacy web/admin aliases must preserve path and query on a 308",
  );
  assert.match(
    script,
    /http_status "\$LEGACY_API_URL\/health"/,
    "the old-client API bridge must remain a direct health-checked alias",
  );
});

test("railway-acceptance > gototrack merchant smoke supports optional customer auth", () => {
  assert.match(
    script,
    /CUSTOMER_JWT="\$\{CUSTOMER_JWT:-\}"/,
    "customer token must be an explicit opt-in env var",
  );
  assert.match(
    script,
    /gototrack\/merchants rejects unauthenticated calls \(401\)/,
    "smoke must still prove the customer route is guarded",
  );
  assert.match(
    script,
    /gototrack\/merchants authenticated data probe skipped \(set CUSTOMER_JWT to enable\)/,
    "missing customer auth should be reported as SKIP, not WARN",
  );
  assert.doesNotMatch(
    script,
    /gototrack\/merchants requires authentication[\s\S]*skipping data check/,
    "expected auth should not consume the warning budget",
  );
});

test("railway-acceptance > CUSTOMER_JWT is not passed as a curl command argument", () => {
  assert.match(
    script,
    /customer_http_status\(\)[\s\S]*--config -/,
    "authenticated status probe should feed curl config over stdin",
  );
  assert.match(
    script,
    /customer_http_body\(\)[\s\S]*--config -/,
    "authenticated body probe should feed curl config over stdin",
  );
  assert.doesNotMatch(
    script,
    /-H "Authorization: Bearer \$CUSTOMER_JWT"/,
    "CUSTOMER_JWT must not appear in curl argv",
  );
});
