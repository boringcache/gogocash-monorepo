---
type: Surface
title: Admin navigation
description: The primary operational entry stays one click from the sidebar.
tags: [audience:internal, admin, surfaces]
timestamp: 2026-07-26T00:00:00Z
---

# Admin navigation

**Platform Dashboard** is the primary operational entry point and stays **one
click from the sidebar** — never buried in a submenu.

When adding admin surfaces, weigh them against that: an operator's most frequent
destination does not get demoted to make room for a rarely-used page.

**Markets** is a single sidebar destination at `/markets`. The cockpit lists
every compile-time market and drills into `/markets/VN` (and the other ISO2
codes) for availability, app menu, social-login overlay, and CMS occupancy.
Old URLs `/market-availability` and `/app-menu` redirect there.

Do not add feature toggles next to “Resume withdrawals”. A Quest switch
sitting next to a payout brake is an accident waiting to happen. The country
page keeps those sections visually separated. See [app-menu](./app-menu.md).
