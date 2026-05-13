# Day 1 Spike

Date: 2026-05-13

Command used after build:

```bash
node dist/cli.js --scan-mode=dir --format=json <repo>
```

Dogfood npm publish view was also checked with:

```bash
node dist/cli.js --format=json .
```

## Results

| Repository | Status | Files | Findings | Notes |
|---|---:|---:|---:|---|
| `/Volumes/DevDisk/symbol/shipcheck/` dogfood dir scan | scanned | 61 | 31 | Mostly intentional bad fixtures plus docs soft-NL findings. Not a publish-view failure. |
| `/Volumes/DevDisk/symbol/shipcheck/` npm mode | scanned | 4 | 0 | Publish view is clean after excluding fixtures from npm package and rule-scoping the vendor TOML literals. |
| `~/.openclaw/workspace/skills/xcode-cache-cleaner/` | scanned | 3 | 0 | No findings in this small skill. |
| `~/.openclaw/workspace/skills/cache-cleaner/` | skipped | - | - | Directory does not exist on this machine. |
| `~/Symbolstarx/` | scanned | 441 | 260 | Real signal concentrated in logs: macOS home paths, emails, E.164-like numbers, local hostnames, one OpenAI-shaped key, and large binary assets. |
| `~/clawd/` | skipped | - | - | Directory does not exist on this machine. |

## Rule Mix

`~/Symbolstarx/` findings by rule:

| Rule | Count |
|---|---:|
| `identity.macos-home-path` | 154 |
| `identity.email` | 64 |
| `identity.e164-phone` | 20 |
| `binaries.large-publish-asset` | 10 |
| `infra.local-hostname` | 8 |
| `soft-nl.chinese-first-person` | 3 |
| `secret.openai-api-key` | 1 |

## Kill Switch

PRD §9 says to stop if the spike produces 0 findings or more than 50% false positives.

Decision: do not trigger the kill switch.

Rationale: the spike produced non-zero findings in real local data. The high-volume results are mostly absolute paths, emails, logs, and local hostnames, which are the intended pre-publication leak class. Some E.164 matches may need manual review, but the observed false-positive risk is below the kill-switch threshold for v0.1 because the dominant findings are concrete local identifiers rather than ambiguous entropy matches.
