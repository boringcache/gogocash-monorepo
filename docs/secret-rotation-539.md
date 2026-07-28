# Secret hygiene & rotation runbook

> **Scope:** W1b credential classification, rotation, restriction, and
> revocation. The deterministic redacted history baseline is containment only.
> Provider-console work stays open until value-free receipts exist.

## Status at a glance (verified 2026-07-28)

| Item                                                        | State                                            | Owner                        |
| ----------------------------------------------------------- | ------------------------------------------------ | ---------------------------- |
| Remove `vars-*.json` / `err-*.txt` dumps                    | ✅ done (none tracked, `.gitignore` blocks them) | —                            |
| `secret_scanning`                                           | ✅ enabled                                       | —                            |
| `secret_scanning_push_protection`                           | ✅ enabled                                       | —                            |
| Gitleaks `8.30.1` HEAD-history baseline + regression canary | ✅ implemented                                   | repository                   |
| `secret_scanning_non_provider_patterns`                     | ❌ disabled                                      | 👤 org owner / billing       |
| Rotate exposed credentials                                  | ❌ pending                                       | 👤 human (provider consoles) |

The repository is private today, but repository visibility does not make a
committed credential safe. Every confirmed credential is rotated/restricted and
the old value revoked; scanning is preventive only.

Baseline provenance and the nine value-free classifications live in
`.gitleaks-baseline-metadata.json`. It records source SHA, config hash, scanner
version, scan scope, fingerprints, rules, historical paths, owner, and
disposition without raw matches or author email.

---

## Part A — `non_provider_patterns` (and why gitleaks covers the gap)

`secret_scanning_non_provider_patterns` catches high-entropy **custom** keys
(e.g. `JWT_SECRET`). Enabling it requires a **GitHub Secret Protection / Advanced
Security** entitlement on the org plan. Without it, the API PATCH is _accepted
but silently no-ops_ (confirmed on this repo — see issue history).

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

### Rotation order

Rotate infra/provider keys first; rotate JWT signing secrets last (they log
everyone out — see blast radius).

| #   | Credential                               | Rotate in                                           | Update in                                                                                       | Notes                                                                                                              |
| --- | ---------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | **Cloudflare R2** access key id + secret | Cloudflare dashboard → R2 → Manage API tokens       | Media stacks plus Railway `mongo-backup`                                                        | Media and backup tokens remain separate; Depot restore receives a distinct read-only token.                        |
| 2   | **Cloudflare API token**                 | Cloudflare → My Profile → API Tokens                | wherever consumed (DNS/Workers automation)                                                      | Scope the new token minimally.                                                                                     |
| 3   | **Resend API key**                       | Resend dashboard → API Keys                         | GCP `gogocash-*-resend-api-key`; Railway API var `RESEND_API_KEY`                               | Transactional email.                                                                                               |
| 4   | **Involve Asia secret(s)**               | Involve Asia portal                                 | Every active and rollback stack                                                                 | Cover both current and legacy `INVOLVE_SECRET` / `INVOLVE_SECRET_OLD`, plus postback credentials where configured. |
| 5   | **MongoDB Atlas** root/user password     | Atlas → Database Access → Edit user → Edit password | `MONGO_URI` in GCP `gogocash-*-mongo-uri` + Railway API var                                     | Prefer a **scoped app user** over the root account.                                                                |
| 6   | **Dedicated derivation secrets**         | generate independent random 32+ byte values         | `ANALYTICS_ACTOR_HMAC_SECRET`, `MEDIA_UPLOAD_SIGNING_SECRET` in every active and rollback stack | Must exist and be verified before either JWT rotation.                                                             |
| 7   | **`JWT_ADMIN_SECRET`** (admin)           | generate new random 32+ bytes                       | every active and rollback admin trust domain                                                    | Rotate independently; verify admin login and old-token rejection.                                                  |
| 8   | **`JWT_SECRET`** (customer)              | generate new random 32+ bytes                       | every active and rollback customer trust domain                                                 | Rotate independently; verify customer login, old-token rejection, analytics continuity, and uploads.               |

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

Confirmed active provider credentials receive same-day treatment. All other
confirmed rotations/restrictions are due within seven days. No value, raw
match, or decrypted environment output belongs in the tracking issue.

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
- [ ] Native Depot `devsecops-gate` is green with Gitleaks, Semgrep, and Trivy
      each reporting `success`.
- [ ] `ANALYTICS_ACTOR_HMAC_SECRET` and `MEDIA_UPLOAD_SIGNING_SECRET` are
      deployed and continuity-verified before JWT rotation.
- [ ] Each credential in the table rotated, updated in the secret store,
      redeployed, verified, and the old value revoked.
- [ ] Firebase Android API key restricted in GCP.
- [ ] Redacted rotation/entitlement receipt attached to the issue (no values).
