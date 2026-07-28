---
type: Policy
title: Cost budget
description: Pillar 5 — lean compute, Depot subscription maximize, preserved EAS quota, cached third-party calls.
tags: [audience:internal, practice, cost]
timestamp: 2026-07-28T00:00:00Z
---

# Cost budget

Runway is an engineering constraint, not a finance problem. Max runway, lean
compute.

## Infra & DB optimization

Design queries, caches, and indexes to minimise CPU and RAM across Railway and
managed databases. Staging Atlas is **M0 / 512 MB** — it cannot hold a
production dataset.

## Build & pipeline quota preservation

Prefer hot updates / dynamic deployment strategies where appropriate — ship
JS-only fixes over the air (Expo OTA) to conserve native EAS build quota. The
rules for what OTA can and cannot carry are in
[ota-vs-native](../delivery/ota-vs-native.md).

EAS free-tier Android quota can block cloud builds entirely; OTA keeps shipping
while it is exhausted, which is exactly why the distinction is a cost concern
and not just a mechanics one.

**Depot is subscribed** — maximize runners, Depot CI, and container bake/cache
rather than burning blocked GitHub-hosted Actions minutes. Local git hooks remain
load-bearing; see [ci-workflows](../delivery/ci-workflows.md).

## Third-party API caching

Cache external service calls — affiliate networks, SMS/auth providers, AI token
calls — to prevent pay-per-call billing spikes.

## Precedent: GitHub Actions

CI was **deleted for cost** on 2026-07-25, then lean-reintroduced and moved onto
**Depot** so Actions minutes stay off the blocked GitHub-hosted pool. That
pressure is why we maximize the Depot subscription and keep hooks as the
always-on gate. See [deploy-lanes](../delivery/deploy-lanes.md).
