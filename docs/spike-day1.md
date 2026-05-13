# Day 1 Spike

Date: 2026-05-13 (re-run after P0 fixes: 9e5bea8 / 654eca0 / 32f3d67 / 6c167d8 / 099c371)

## Methodology

```bash
# npm-publish view
node dist/cli.js --format=json <repo>

# dir-mode view (everything except default excludes)
node dist/cli.js --scan-mode=dir --format=json <repo>
```

## Results

| Repository | Mode | Files | Findings | Notes |
|---|---|---:|---:|---|
| `/Volumes/DevDisk/symbol/shipcheck/` (dogfood) | npm | 4 | **0** | Publish view clean ✅ |
| `/Volumes/DevDisk/symbol/shipcheck/` | dir | 65 | 27 | Mostly intentional `fixtures/bad/*` + `PRD.md` soft-NL + `src/engines/*.ts` regex literal self-match. |
| `~/.openclaw/workspace/skills/xcode-cache-cleaner/` | dir | 4 | **0** | Published skill is clean ✅ |
| `~/.openclaw/workspace/skills/cache-cleaner/` | — | — | — | Does not exist on this machine. |
| `~/Symbolstarx/` | dir | 441 | 260 (pre-fix) | Not re-scanned after fixes per Scott's instruction (not part of publish flow). Pre-fix sample preserved for rule-mix analysis. |
| `~/clawd/` | — | — | — | Does not exist on this machine. |

## Rule Mix — shipcheck dir mode (n=27)

| Rule | Count |
|---|---:|
| `soft-nl.chinese-first-person` | 5 |
| `identity.macos-home-path` | 5 |
| `infra.local-hostname` | 3 |
| `identity.email` | 3 |
| `secret.aws-access-key` | 1 |
| `secret.github-pat-classic` | 1 |
| `secret.openai-project-key` | 1 |
| `secret.pem-private-key` | 1 |
| `secret.ssh-private-key` | 1 |
| `identity.china-mobile` | 1 |
| `identity.e164-phone` | 1 |
| `infra.private-ip` | 1 |
| `infra.tailscale-hostname` | 1 |
| `infra.private-git-remote` | 1 |
| `binaries.large-publish-asset` | 1 |

Breakdown by source:

- ~10 findings in `fixtures/bad/*` — **intentional** (the test suite asserts these are caught).
- ~10 in `PRD.md` / `docs/discussion.md` — soft-NL, identity references in document narrative.
- ~7 in `src/engines/*.ts` and `rules/gitleaks-subset.toml` — regex literals matching themselves (e.g. `infra.local-hostname` regex contains `.lan`/`.local`).

None of these flow through the publish view: `npm` mode reports 0 findings because `package.json.files` restricts the publish set to `dist/`, `rules/`, `README.md`, `LICENSE`.

## Kill Switch

PRD §9 — stop if 0 findings or >50% false positives.

**Decision: do not trigger kill switch.**

Rationale:
1. Non-zero findings produced on a real target (`~/Symbolstarx/`, pre-fix) with the expected category mix (home paths, emails, phones, local hostnames).
2. Fixture `bad/*` cases are caught with 100% recall (22 vitest cases green).
3. Dogfood publish view (npm mode) is **0 finding** after `654eca0` removed personal terms from rule source — proving the product can pass its own bar.
4. Self-match in dir mode is a known artifact of running over the rule source itself; users would not encounter this in normal pre-publish use.

## Action Items Carried into v0.1.0

- ✅ Tighten home-path regex (no whitespace in segments, max 8 segments) — `9e5bea8`
- ✅ Strip `Symbolstarx`/`clawd`/`Scott` literals from `src/engines/*.ts` — `654eca0`
- ✅ Drop `--use-gitleaks` placeholder; document under Roadmap — `32f3d67`
- ✅ Constrain OpenAI legacy key regex to exact 48-char length — `6c167d8`
- ✅ Friendlier error when `.shipcheck/last-report.json` is missing — `099c371`
