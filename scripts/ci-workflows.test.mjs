// Contract tests for native Depot CI workflows.
//
// WHY THIS EXISTS: GitHub Actions was retired for cost on 2026-07-25, then
// reintroduced lean on Depot runners, then cut over to *native* Depot CI so the
// private repo does not burn GitHub Actions minutes. This test is the drift
// guard that keeps .depot/workflows lean, Depot-sized, secret-safe, and the
// sole active scheduler. Wired into .githooks/pre-push. Zero npm deps.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(resolve(repoRoot, rel), 'utf8');
const exists = (rel) => existsSync(resolve(repoRoot, rel));
const stripComments = (body) =>
  body
    .split('\n')
    .map((line) => line.replace(/(^|\s)#.*$/, '$1'))
    .join('\n');

const CI = '.depot/workflows/ci.yml';
const SETUP = '.depot/actions/setup-node-monorepo/action.yml';
const VERIFY = '.depot/workflows/pre-deploy-verify.yml';
const BACKUP = '.depot/workflows/mongo-r2-backup.yml';
const DRILL = '.depot/workflows/mongo-restore-drill.yml';
const DOCKER_CACHE = '.depot/workflows/docker-cache.yml';
const DEVSECOPS = '.depot/workflows/devsecops.yml';
const IMAGES = '.depot/workflows/images.yml';
const DEPOT_JSON = 'depot.json';
const DOCKER_BAKE = 'docker-bake.hcl';
const GH_WORKFLOWS_DIR = '.github/workflows';

const ACTIVE_DEPOT = [CI, SETUP, VERIFY, BACKUP, DRILL, DOCKER_CACHE, DEVSECOPS, IMAGES];

test('all native Depot workflow files exist', () => {
  for (const f of [...ACTIVE_DEPOT, DEPOT_JSON, DOCKER_BAKE]) {
    assert.ok(exists(f), `missing workflow file: ${f}`);
  }
});

test('GitHub Actions workflows are retired — no active pull_request/push/schedule', () => {
  assert.ok(exists(`${GH_WORKFLOWS_DIR}/README.md`), 'GH workflows README must explain the cutover');
  const yml = readdirSync(resolve(repoRoot, GH_WORKFLOWS_DIR)).filter((f) => f.endsWith('.yml'));
  assert.equal(
    yml.length,
    0,
    `active .github/workflows/*.yml must be removed (found: ${yml.join(', ') || 'none'}); use .depot/workflows`,
  );
});

test('ci.yml gates pull requests into main', () => {
  const ci = read(CI);
  assert.match(ci, /pull_request:/, 'ci.yml must trigger on pull_request');
  assert.match(
    ci,
    /branches:\s*\[\s*main\s*\]|branches:[\s\S]*?-\s*main/,
    'ci.yml must target the main branch',
  );
});

test('ci.yml exposes a single ci-gate aggregation job', () => {
  assert.match(
    read(CI),
    /^\s{2}ci-gate:/m,
    'ci.yml must define a ci-gate job (the one status check to require)',
  );
});

test('ci.yml uses non-mutating lint:ci, never the auto-fixing lint', () => {
  const ci = read(CI);
  assert.match(ci, /lint:ci/, 'ci.yml must use lint:ci');
  assert.doesNotMatch(
    ci,
    /run:\s*npm run lint(?!:ci)\b/,
    'ci.yml must not run the mutating `npm run lint`',
  );
});

test('ci.yml stays lean — none of the heavy jobs that made CI too expensive', () => {
  const ci = stripComments(read(CI));
  const heavy = [
    /docker build/i,
    /mongodump/i,
    /image:\s*mongo/i,
    /next build/i,
    /expo export/i,
    /eas build/i,
    /runs-on:\s*macos/i,
    /trivy/i,
    /semgrep/i,
  ];
  for (const h of heavy) {
    assert.doesNotMatch(ci, h, `ci.yml must not contain a heavy step matching ${h}`);
  }
});

test('Depot workflows run on depot-ubuntu-24.04* runners', () => {
  const depotRunner = /runs-on:\s*depot-ubuntu-24\.04(?:-\d+)?\b/;
  for (const file of [CI, VERIFY, BACKUP, DRILL, DOCKER_CACHE, DEVSECOPS, IMAGES]) {
    const body = stripComments(read(file));
    assert.match(body, depotRunner, `${file} must use a depot-ubuntu-24.04* runner`);
    assert.doesNotMatch(
      body,
      /runs-on:\s*ubuntu-24\.04\b/,
      `${file} must not use GitHub-hosted ubuntu-24.04`,
    );
  }
});

test('heavy CI jobs use 8-CPU Depot runners; docker-cache bakes on Depot', () => {
  const ci = stripComments(read(CI));
  for (const job of ['api', 'app', 'admin', 'repo-wide']) {
    assert.match(
      ci,
      new RegExp(`^\\s{2}${job}:[\\s\\S]*?runs-on:\\s*depot-ubuntu-24\\.04-8`, 'm'),
      `${job} must run on depot-ubuntu-24.04-8`,
    );
  }
  const bake = stripComments(read(DOCKER_CACHE));
  assert.match(bake, /depot\/bake-action@/, 'docker-cache must use depot/bake-action');
  assert.match(bake, /docker-bake\.hcl/, 'docker-cache must bake docker-bake.hcl');
  assert.match(bake, /id-token:\s*write/, 'docker-cache needs OIDC for Depot');
  assert.match(read(DEPOT_JSON), /"id"\s*:\s*"8jr212srbj"/, 'depot.json must pin project 8jr212srbj');
});

test('setup-node composite pins Node 26 and installs with npm ci', () => {
  const s = read(SETUP);
  assert.match(s, /node-version:\s*["']?26["']?/, 'composite must pin Node 26');
  assert.match(s, /npm ci/, 'composite must install via npm ci');
});

test('ci.yml references the Depot-local setup-node composite', () => {
  assert.match(
    read(CI),
    /\.\/\.depot\/actions\/setup-node-monorepo/,
    'ci.yml must use ./.depot/actions/setup-node-monorepo',
  );
});

test('pre-deploy-verify runs on preview + production and reuses the acceptance script', () => {
  const v = read(VERIFY);
  assert.match(v, /-\s*preview/, 'must trigger on the preview branch');
  assert.match(v, /-\s*production/, 'must trigger on the production branch');
  assert.match(v, /railway-acceptance\.sh/, 'must reuse scripts/railway-acceptance.sh');
});

test('pre-deploy-verify preview lane smokes Railway *-preview host pairs', () => {
  const v = read(VERIFY);
  assert.match(v, /echo "api_url=https:\/\/api-preview\.gogocash\.co"/);
  assert.match(v, /echo "admin_url=https:\/\/admin-preview\.gogocash\.co"/);
  assert.match(v, /echo "app_web_url=https:\/\/preview\.gogocash\.co"/);
});

test('pre-deploy-verify production lane smokes canonical hosts after Railway cutover', () => {
  const v = read(VERIFY);
  assert.match(v, /echo "api_url=https:\/\/api\.gogocash\.co"/);
  assert.match(v, /echo "admin_url=https:\/\/admin\.gogocash\.co"/);
  assert.match(v, /echo "app_web_url=https:\/\/app\.gogocash\.co"/);
  assert.doesNotMatch(
    v,
    /echo "api_url=https:\/\/api-beta\.gogocash\.co"/,
    'production lane must not treat api-beta as its own API host',
  );
});

test('Railway stays the sole scheduled backup producer', () => {
  const w = read(BACKUP);
  assert.match(w, /workflow_dispatch:/, `${BACKUP} must stay available for break-glass runs`);
  assert.doesNotMatch(w, /schedule:/, `${BACKUP} must not compete with the Railway cron`);
});

test('restore drill stays scheduled', () => {
  assert.match(read(DRILL), /schedule:/, 'restore drill must stay scheduled');
});

test('devsecops.yml scans secrets history and runs Semgrep + Trivy wiring', () => {
  const w = stripComments(read(DEVSECOPS));
  assert.match(w, /gitleaks/, 'devsecops must run gitleaks');
  assert.match(w, /semgrep/, 'devsecops must run Semgrep (CodeQL alternative without GHAS)');
  assert.match(w, /trivy/i, 'devsecops must reference Trivy for image/fs scanning');
  assert.match(w, /schedule:/, 'devsecops must have a weekly schedule');
  assert.match(w, /pull_request:/, 'devsecops must also gate PRs');
});

test('images.yml publishes env-tagged images to GHCR after bake', () => {
  const w = stripComments(read(IMAGES));
  assert.match(w, /depot\/bake-action@/, 'images must use depot/bake-action');
  assert.match(w, /ghcr\.io/, 'images must target GHCR');
  assert.match(w, /trivy/i, 'images must scan with Trivy before/with publish');
  assert.match(
    w,
    /VERSION=0\.72\.0/,
    'images must pin a live Trivy release (0.58.x 404s)',
  );
  assert.match(
    w,
    /branches:\s*\[preview,\s*production\]|-\s*preview/,
    'images must trigger on preview',
  );
  assert.match(
    w,
    /branches:\s*\[preview,\s*production\]|-\s*production/,
    'images must trigger on production',
  );
  assert.doesNotMatch(w, /schedule:/, 'images must not be on a cron (deploy-tied only)');
});

test('docker-bake.hcl exposes cache-warm and deploy groups', () => {
  const bake = stripComments(read(DOCKER_BAKE));
  assert.match(bake, /group\s+"cache-warm"/, 'bake must define cache-warm group');
  assert.match(bake, /group\s+"preview"/, 'bake must define preview deploy group');
  assert.match(bake, /group\s+"production"/, 'bake must define production deploy group');
  assert.match(bake, /ghcr\.io\/mygogocash/, 'deploy targets must tag ghcr.io/mygogocash/*');
});

test('docker-bake.hcl app-web uses backend account data source for hosted export', () => {
  // webExportEnvGuard refuses EXPO_PUBLIC_WEB_BUILD_HOSTED builds unless
  // ACCOUNT_DATA_SOURCE is exactly "backend" (fixtures/api silent-ship bugs).
  const bake = stripComments(read(DOCKER_BAKE));
  assert.match(
    bake,
    /EXPO_PUBLIC_ACCOUNT_DATA_SOURCE\s*=\s*"backend"/,
    'bake must set EXPO_PUBLIC_ACCOUNT_DATA_SOURCE=backend',
  );
  assert.doesNotMatch(
    bake,
    /EXPO_PUBLIC_ACCOUNT_DATA_SOURCE\s*=\s*"api"/,
    'bake must not use the illegal "api" data-source value',
  );
});

for (const [name, file] of [
  ['backup', BACKUP],
  ['restore-drill', DRILL],
]) {
  test(`${name} workflow never inlines a real Mongo credential`, () => {
    const w = read(file);
    assert.match(w, /\$\{\{\s*secrets\./, `${name} must reference repository secrets by name`);
    assert.doesNotMatch(w, /mongodb\+srv:\/\//, `${name} must not inline an Atlas srv URI`);
    assert.doesNotMatch(
      w,
      /mongodb:\/\/[^\s"'/]*@/,
      `${name} must not inline a credentialed Mongo URI`,
    );
    assert.match(
      w,
      /secrets\.MONGO_BACKUP_R2_/,
      `${name} must use dedicated MONGO_BACKUP_R2_* secrets`,
    );
    for (const publicName of [
      'R2_BUCKET',
      'R2_ACCESS_KEY_ID',
      'R2_SECRET_ACCESS_KEY',
      'R2_ACCOUNT_ID',
    ]) {
      assert.doesNotMatch(
        w,
        new RegExp(`secrets\\.${publicName}\\b`),
        `${name} must not reuse the app's public-media secret secrets.${publicName}`,
      );
    }
  });
}
