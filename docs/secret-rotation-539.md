# Secret hygiene & rotation runbook (issue #539)

> **Scope:** the human-only remainder of [#539](https://github.com/mygogocash/gogocash-monorepo/issues/539).
> The code/repo half is done and CI-enforced; the two items below need a human
> with org/billing and third-party console access.

## Status at a glance (verified 2026-07-24)

| Item | State | Owner |
|---|---|---|
| Remove `vars-*.json` / `err-*.txt` dumps | ✅ done (none tracked, `.gitignore` blocks them) | — |
| `secret_scanning` | ✅ enabled | — |
| `secret_scanning_push_protection` | ✅ enabled | — |
| gitleaks CI gate + local pre-commit | ✅ shipped (this PR) | — |
| `secret_scanning_non_provider_patterns` | ❌ disabled | 👤 org owner / billing |
| Rotate exposed credentials | ❌ pending | 👤 human (provider consoles) |

The repo is **public**, so any credential ever committed must be treated as
compromised and rotated — push protection and scanning are preventive only.

---

## Part A — `non_provider_patterns` (and why gitleaks covers the gap)

`secret_scanning_non_provider_patterns` catches high-entropy **custom** keys
(e.g. `JWT_SECRET`). Enabling it requires a **GitHub Secret Protection / Advanced
Security** entitlement on the org plan. Without it, the API PATCH is *accepted
but silently no-ops* (confirmed on this repo — see issue history).

**Two ways to close this:**

1. **Preferred (free):** the gitleaks CI job + pre-commit hook added in this PR
   already detect high-entropy custom keys — including `JWT_SECRET`,
   `JWT_ADMIN_SECRET`, `MONGO_URI`, `RESEND_API_KEY`, Cloudflare R2 keys, and
   Involve secrets (see `.gitleaks.toml`). This is the functional equivalent of
   `non_provider_patterns` and needs no plan upgrade.
2. **Native (paid):** if the org enables GitHub Secret Protection, also flip the
   toggle (Settings → Code security → Secret scanning), or:
   ```bash
   gh api -X PATCH repos/mygogocash/gogocash-monorepo \
     -f 'security_and_analysis[secret_scanning_non_provider_patterns][status]=enabled'
   ```
   Verify it actually took effect (not a silent no-op):
   ```bash
   gh api repos/mygogocash/gogocash-monorepo --jq '.security_and_analysis.secret_scanning_non_provider_patterns'
   ```

If the org will not buy the entitlement, **narrow the ticket** to "covered by
gitleaks" and close on that basis.

---

## Part B — Credential rotation (👤 human, do NOT skip)

Credentials that were surfaced in the old local plaintext dumps must be rotated.
Each is rotated in its own provider console, then updated everywhere it is
consumed, then the service is redeployed and verified.

> **Never paste secret values into chat, issues, commits, or logs.** Rotate in
> the console; store only in the secret manager (GCP Secret Manager for prod,
> Railway variables for staging/dev).

### Rotation order (least → most disruptive)

Rotate infra/provider keys first; rotate JWT signing secrets last (they log
everyone out — see blast radius).

| # | Credential | Rotate in | Update in | Notes |
|---|---|---|---|---|
| 1 | **Cloudflare R2** access key id + secret | Cloudflare dashboard → R2 → Manage API tokens | GCP Secret Manager `gogocash-*-r2-*`; Railway API vars | Used for media/backup (`mongo-r2-backup.yml`). |
| 2 | **Cloudflare API token** | Cloudflare → My Profile → API Tokens | wherever consumed (DNS/Workers automation) | Scope the new token minimally. |
| 3 | **Resend API key** | Resend dashboard → API Keys | GCP `gogocash-*-resend-api-key`; Railway API var `RESEND_API_KEY` | Transactional email. |
| 4 | **Involve Asia secret(s)** | Involve Asia portal | GCP `gogocash-*-involve-secret` / `-involve-postback-secret`; Railway | Mind the `INVOLVE_SECRET` vs `INVOLVE_POSTBACK_SECRET` split. |
| 5 | **MongoDB Atlas** root/user password | Atlas → Database Access → Edit user → Edit password | `MONGO_URI` in GCP `gogocash-*-mongo-uri` + Railway API var | Prefer a **scoped app user** over the root account. |
| 6 | **`JWT_SECRET`** (customer) | generate new random 32+ bytes | GCP `gogocash-*-jwt-secret`; Railway API `JWT_SECRET` | ⚠️ invalidates all **customer** sessions. |
| 7 | **`JWT_ADMIN_SECRET`** (admin) | generate new random 32+ bytes | GCP `gogocash-*-jwt-admin-secret`; Railway API `JWT_ADMIN_SECRET` | ⚠️ invalidates all **admin** sessions. |

Generate a fresh signing secret (do not reuse across envs):
```bash
openssl rand -base64 48
```

### Per-credential procedure

1. Create the **new** value in the provider console.
2. Store it in **GCP Secret Manager** (prod) and **Railway variables**
   (staging/dev). Bump the Secret Manager version; deploy maps `name:latest`.
3. **Redeploy** the consuming service (API on Railway; prod via the GCP
   build/release lane — see `docs/railway-execution-runbook.md`).
4. **Verify** the service is healthy on the new value.
5. **Revoke/delete** the old value in the provider console.

### Blast radius — JWT rotation

Rotating `JWT_SECRET` / `JWT_ADMIN_SECRET` immediately invalidates every issued
token in that trust domain. Effect:

- **Customers** must re-authenticate (Firebase phone OTP re-exchange). Native
  apps holding a stored backend JWT get a 401 and must re-login.
- **Admins** are logged out and must sign in again.

Rotate during a low-traffic window and announce it. The two secrets are
independent trust domains — rotating one does not affect the other.

---

## Also worth doing (surfaced during this work)

- **Restrict the Firebase Android API key** (`apps/app/google-services.json`).
  It legitimately ships in the APK (not a leak), but should be locked down in
  GCP → APIs & Services → Credentials (Android app package + SHA-1 restriction,
  API allow-list). Tracked here so the gitleaks allowlist entry has a paper trail.
- Enable `secret_scanning_validity_checks` if/when the plan allows — it flags
  which detected secrets are still live.

---

## Verification checklist (close #539 when all ✅)

- [ ] `gh api repos/mygogocash/gogocash-monorepo --jq '.security_and_analysis'`
      shows `push_protection: enabled` (already ✅) and either
      `non_provider_patterns: enabled` **or** an explicit "covered by gitleaks"
      note on the issue.
- [ ] Secret-scan CI is green on `main` (`.github/workflows/secret-scan.yml`).
- [ ] Each credential in the table rotated, updated in the secret store,
      redeployed, verified, and the old value revoked.
- [ ] Firebase Android API key restricted in GCP.
- [ ] Redacted rotation/entitlement receipt attached to the issue (no values).
