# Release-readiness evidence

`scripts/promote.sh` checks the exact source commit before moving `preview` or
`production`. A new commit is promotable only when:

- GitHub reports `CI gate` and `Release readiness · DevSecOps` as completed
  successfully. Missing, pending, skipped, neutral, cancelled, or failed checks
  block.
- GitHub associates the exact commit with the declared merged PR and reports a
  current `APPROVED` review from someone other than the PR author. The review
  must cover the PR's final `head.sha`; an approval on an older revision blocks.

Both required workflows run on the PR and again after merge to `main`. The
post-merge run is load-bearing: GitHub attaches PR checks to a different SHA,
while promotion deliberately verifies the exact commit that will reach
`preview` and `production`.

The GitHub review object is the review receipt. It has authenticated reviewer
identity, review state, reviewed commit, and durable URL. Promotion does not
accept a local findings ledger or waiver because a local file cannot prove who
authored or approved it. If any GitHub evidence is unavailable, promotion fails
closed. Repository identity is pinned to
`mygogocash/gogocash-monorepo`; CLI, environment, or Git remote disagreement
also blocks.
