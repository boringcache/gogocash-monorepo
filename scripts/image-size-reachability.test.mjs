// #2067 — mechanical re-derivation of the image-size Trivy waiver.
//
// WHY THIS EXISTS
//
// `.trivyignore.yaml` accepts CVE-2025-71329 / CVE-2025-71330 on the exact
// purl `pkg:npm/image-size@1.2.1` because there is still no fixed 1.x release
// and Metro still depends on `image-size ^1.0.2`. The waiver's own statement
// forbids extending expiry without re-deriving reachability. This suite is
// that derivation, rerun on every security/Trivy job: if the lockfile copy,
// Metro pin, or install policy moves, CI fails before Trivy honours a stale
// exception.
//
// Zero-dependency `node:test` so Depot can run it before `npm ci`.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel) {
  return readFileSync(resolve(repoRoot, rel), 'utf8');
}

function workspaceManifest(workspace) {
  return JSON.parse(read(`${workspace}/package.json`));
}

function imageSizeCopies(packages) {
  return Object.entries(packages)
    .filter(
      ([path, pkg]) =>
        path === 'node_modules/image-size' ||
        path.endsWith('/node_modules/image-size') ||
        pkg?.name === 'image-size',
    )
    .map(([path, pkg]) => ({ path, version: pkg.version }));
}

test('lockfile still has exactly one image-size copy at the waived 1.2.1', () => {
  const lock = JSON.parse(read('package-lock.json'));
  assert.deepEqual(imageSizeCopies(lock.packages ?? {}), [
    { path: 'node_modules/image-size', version: '1.2.1' },
  ]);
});

test('hoisted metro still depends on image-size ^1.0.2', () => {
  const lock = JSON.parse(read('package-lock.json'));
  const metro = lock.packages?.['node_modules/metro'];
  assert.ok(metro, 'metro must remain a hoisted lockfile package');
  assert.equal(metro.version, '0.84.4');
  assert.equal(metro.dependencies?.['image-size'], '^1.0.2');
});

test('API and admin manifests do not declare image-size', () => {
  for (const workspace of ['apps/api', 'apps/admin']) {
    const pkg = workspaceManifest(workspace);
    for (const field of [
      'dependencies',
      'devDependencies',
      'optionalDependencies',
    ]) {
      assert.equal(
        pkg[field]?.['image-size'],
        undefined,
        `${workspace} ${field} must not depend on image-size`,
      );
    }
  }
});

test('legacy-peer-deps remains the policy that keeps metro out of API images', () => {
  const npmrc = read('.npmrc');
  assert.match(npmrc, /legacy-peer-deps\s*=\s*true/);
  const apiDocker = read('apps/api/Dockerfile');
  const adminDocker = read('apps/admin/Dockerfile');
  assert.match(apiDocker, /npm ci --legacy-peer-deps/);
  assert.match(adminDocker, /npm ci --legacy-peer-deps/);
});

test('asset magic-byte guard and exact-version Trivy waiver still match 1.2.1', () => {
  assert.equal(
    existsSync(resolve(repoRoot, 'scripts/image-asset-magic-bytes.test.mjs')),
    true,
  );
  const waiver = read('.trivyignore.yaml');
  assert.match(waiver, /id:\s*CVE-2025-71329/);
  assert.match(waiver, /id:\s*CVE-2025-71330/);
  const purls = [
    ...waiver.matchAll(/"pkg:npm\/image-size@([0-9.]+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual(
    purls,
    ['1.2.1', '1.2.1'],
    'waiver must stay scoped to two exact 1.2.1 entries',
  );
});
