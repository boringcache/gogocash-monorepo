---
type: Policy
title: GoGoTrack detection data
description: Only enabled-merchant packages are uploaded, unmatched rows keep no observation fields, and detection events expire after 90 days.
tags: [audience:internal, compliance, gototrack]
timestamp: 2026-07-28T00:00:00Z
---

# GoGoTrack detection data

The Android detector reads the foreground app package. That is the most
privacy-sensitive datum in the product — a durable log of which apps a member
opens — so what leaves the device and how long it survives is a compliance
question, not just a product one.

Fixed in #973. Before that, the detector uploaded **every** foreground package
and the server persisted it forever, whether or not it matched a merchant.

## The three limits

**1. Only enabled-merchant packages are uploaded.** The runner filters the
foreground package against the enabled merchant catalogue before calling the API,
so opening a banking, health or messaging app produces no request at all.

The predicate is a **required** argument
(`apps/app/src/gototrack/detectionRunner.ts`) and it **fails closed** — while the
catalogue is loading, or if its fetch failed, nothing is uploaded. Detecting no
merchant is a recoverable product gap; uploading an unbounded app-usage log is
not.

**2. An unmatched observation keeps no identifying fields.** When the server does
not match a merchant it stores no `package_name`, no `url` and no
`notification_text` (`apps/api/src/gototrack/gototrack.service.ts`).

Safe because nothing reads them on such a row: `gogosense_detection_events` has
exactly one reader, the activation-evidence lookup, and it filters
`matched: true`. Those fields on an unmatched row were liability with no product
value.

**3. Detection events expire after 90 days.** A Mongo TTL index
(`ttl_gototrack_detection_event`, `expireAfterSeconds: 0`) deletes each row 90
days after the observation it records.

The window is derived, not picked: the customer shop page discloses tracking
"within 30 day" then confirm "within 30 day", so cashback is not final for 60
days. 90 days is that plus 30 days of slack for a Missing Order dispute raised at
the very end of it. `expires_at` is stamped from `observed_at`, not from write
time, so a delayed upload cannot buy extra lifetime.

## Analytics

Detection data is **not** forwarded to GA4 or PostHog. The only analytics event on
this path, `gototrack_merchant_detected`, carries `merchant_id`,
`detection_method` and `confidence`, and fires only when a merchant matched. No
package name, URL or notification text is ever captured.

This is what makes the Play Data safety answer "not shared for advertising or
analytics" accurate. Re-verify it before filing the form if the capture call
changes.

## Why the guardrail moved

`gototrack-store-privacy-contract.test.ts` used to "enforce" the non-goals by
asserting that the **markdown file contained the sentence**. The contract said one
thing, the code did another, and the test checked the prose — so the drift was
invisible. The claims are now pinned behaviourally:

| Claim | Test |
| --- | --- |
| non-merchant package ⇒ nothing uploaded | `apps/app/src/__tests__/gototrack-detection-runner.test.ts` |
| empty catalogue ⇒ nothing uploaded | `apps/app/src/__tests__/gototrack-nudge.render.test.tsx` |
| unmatched ⇒ no observation fields | `apps/api/src/gototrack/gototrack.service.spec.ts` |
| 90-day TTL exists and is bounded | `apps/api/src/gototrack/schemas/gototrack-detection-event.schema.spec.ts` |
| filter cannot be made optional | `apps/app/src/__tests__/gototrack-store-privacy-contract.test.ts` |

The lesson generalises: a compliance claim asserted against documentation is not
enforced. Write the disclosure from the behaviour, and pin the behaviour.

## Before filing any Play form

The restricted-permission declaration, prominent disclosure and demo video must
describe **merchant detection**, which is now what the code does. Re-read
`apps/app/docs/gototrack-store-privacy-contract.md` — it carries the
code-referenced version of these claims — and confirm the tests above are still
green.

## Related

[data-rights](./data-rights.md) — export and the consent audit trail.
[fail-open-feature-flags](./fail-open-feature-flags.md) — the sibling
"unset means enabled" class; GoGoTrack's own client flag is one of them.
