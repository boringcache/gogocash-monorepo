---
type: Entity
title: Banners and popups
description: Banners and CMS Modal popups (image) are stored on the API (Mongo); hardcoded post-login text intro retired.
tags: [audience:internal, content]
timestamp: 2026-07-27T00:00:00Z
---

# Banners and popups

## Banners — durable

Home banners live in the Mongo **`banners`** collection, including the `link_*`
fields. They survive a restore from a database dump.

Home hero banners are **strictly market-keyed**. Public `GET /offer/banner-home?country=`
and admin `GET/POST /admin/banner-home?market=` use `WITHDRAW_MARKETS` only.
Untagged legacy rows are Thailand. Empty Vietnam is empty — it does **not**
inherit Thai artwork (unlike top-brands). The customer app appends `country`
only for TH/VN/PH/LA; TW/SG/SEA omit the query and keep today's Thai public
read. Specific-page banners stay global.

## Modal popups — server-backed replace-set

Admin **Modal popups** are stored via `PUT /admin/app-open-popups?market=` in
Mongo collection **`app_open_popup_sets`**. The Thai singleton stays
`key: 'default'`. Named markets use `{ key, market }` equal to the ISO-2 (no
`setDefaultsOnInsert` on those upserts). The public feed is
`GET /app-open-popups?country=` and returns only **customer-visible** rows:
enabled, in the Asia/Bangkok schedule window, and with at least one artwork URL.
Same strict match as home banners: empty VN is `{ popups: [] }`.

There is **no revision history** — each Save replaces the whole set (max 3).
Edit on `/banner/modal-popups`; audit status on `/banner/popup-history`
(labeled **Popup status**).

Enabled without artwork is rejected on Save (admin + API). Draft by leaving
**Enabled** unchecked until images are uploaded.

### Only home promo overlay (#1116)

These image Modal popups are the **only** customer home promo overlay. The old
hardcoded post-login text card ("Every Purchase Pays You Back.") was retired —
it was never CMS-editable. An empty public feed means nothing shows after
login. Saves must hit the real API (`NEXT_PUBLIC_API_URL` set); admin mock mode
never reaches the customer app.

## Home promo rails

`Travel Deals` and `Makeup Must Have` stay **hidden on production customer
hosts** (`gogocash.co`, `www`, `app`, `beta`) via `homePromoVisibility`.
