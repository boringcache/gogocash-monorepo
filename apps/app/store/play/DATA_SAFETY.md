# Play Console — Data safety answers (paste-ready)

Pinned to store-distributed EAS profiles `production` and `production-closed`
(closed test / alpha). Both pin `EXPO_PUBLIC_ENABLE_GOTOTRACK=0`,
`EXPO_PUBLIC_ENABLE_GOGOPASS=0`, and `SENTRY_DISABLE_AUTO_UPLOAD=true`.
Re-derive from the **exact candidate AAB** before submit if flags change.

Package: `co.gogocash.app` · Privacy policy: `https://gogocash.co/privacy-notice`
(listing may still show `/privacy-policy`, which redirects).

Account deletion URL (Data safety form):
**https://app.gogocash.co/account-deletion**

---

## Overview questions

| Console question | Answer for this build |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (TLS) |
| Do you provide a way for users to request that their data is deleted? | **Yes** — in-app Account Settings deletion + web URL above (30-day soft delete) |

---

## Data types collected (account-bound; encrypted in transit)

Mark **Collected = Yes**, **Shared = No** (not sold; not transferred to data
brokers). Purpose notes below match shipped behavior.

### Personal info

| Type | Collected | Purpose | Notes |
| --- | --- | --- | --- |
| Phone number | Yes | Account management, App functionality | Firebase Phone OTP auth |
| Email address | Yes | Account management | Email/password + Google sign-in |
| Name | Yes | Account management | Profile display name when provided |
| User IDs | Yes | Account management, Analytics | Internal account id / auth uid |
| Address | No | — | |
| Other info | No | — | |

### Financial info

| Type | Collected | Purpose | Notes |
| --- | --- | --- | --- |
| Purchase history | No* | — | *Affiliate cashback conversions are merchant-side; we store wallet ledger for the user, not Play Billing SKUs in this build |
| Credit score | No | — | My Rating Score surface is not credit; gated separately |
| Other financial info | Yes | App functionality | Withdrawal payout methods: PromptPay ID / bank account number + bank metadata for payouts |

### Photos and videos / files / contacts / calendar / location

| Type | Collected |
| --- | --- |
| Photos / videos | No (no camera/gallery collection in store v1) |
| Files / docs | No |
| Contacts | No |
| Calendar | No |
| Approximate / precise location | No |

### App activity

| Type | Collected | Notes |
| --- | --- | --- |
| App interactions | Yes (limited) | In-app navigation / product events via **PostHog** only after PDPA/cookie consent |
| In-app search history | No | |
| Installed apps | **No** | **GoGoTrack is off / disabled** on `production` and `production-closed`. `PACKAGE_USAGE_STATS` is **not** present in the store binary (config plugin strips Usage Access + FGS). Do **not** declare installed-apps / Usage Access for this AAB. |
| Other user-generated content | No | No UGC feed |
| Other actions | No | |

### Web browsing / messages / audio

| Type | Collected |
| --- | --- |
| Web browsing history | No |
| Emails / SMS / other messages | No (OTP is Firebase Auth, not stored as message content in-app) |
| Voice / sound recordings | No |

### Device or other IDs

| Type | Collected | Purpose | Notes |
| --- | --- | --- | --- |
| Device or other IDs | Yes | Analytics, Fraud prevention / security | PostHog distinct id / device identifiers only under consent; auth device checks as required by Firebase |

### Crash / diagnostics

| Type | Collected | Notes |
| --- | --- | --- |
| Crash logs | **No** | **Sentry is not used** — founder policy; `EXPO_PUBLIC_SENTRY_DSN` must stay unset. Do not declare crash SDK collection. |
| Diagnostics | No | Beyond PostHog product analytics under consent |
| Other performance data | No | |

---

## Data sharing

For every type marked Collected: **Data is not shared with third parties** in
the Play sense of “sold / transferred for advertising / data brokerage.”

Operational processors (Firebase Auth, Railway API host, PostHog under consent,
payment/payout rails) are service providers under our privacy notice — do not
mark “Shared” unless Play’s current form wording forces a processor disclosure
for a specific type; then mark shared only for that type and point to the
privacy notice.

---

## Ephemeral / required / optional

- Phone / email: **required** for account creation paths that use them.
- Payout PromptPay / bank: **optional** until the user initiates withdraw setup.
- Analytics (PostHog): **optional** — consent-gated; deny ⇒ no product analytics.

---

## GoGoTrack / closed-test reminder

- First store binary and **alpha closed testing** (`production-closed` extends
  `production`): GoGoTrack **disabled**, `PACKAGE_USAGE_STATS` **absent**.
- If a future track ships GoGoTrack, rewrite this form, add restricted-permission
  declarations, prominent disclosure, and demo video — never paste these answers
  for that AAB.
