# Changelog

All notable changes to `@symbolstar/shipcheck` are documented here. This project follows [Keep a Changelog](https://keepachangelog.com/) and [Semantic Versioning](https://semver.org/).

## [0.1.0] — 2026-05-13

Initial release. Best-effort pre-publish PII and secret check for npm packages, OpenClaw skills, and local repos.

### Added

- CLI `shipcheck` with subcommands `init`, `--allow`, `--skip`, and flags `--scan-mode=npm|dir`, `--format=stylish|json`, `--severity-threshold`, `--include-deps`, `--include-git`, `--max-size`.
- npm-publish manifest resolver (`package.json.files` + `.npmignore` + `.gitignore`) without invoking `npm pack`.
- Generic directory mode with default excludes: `node_modules .git dist build .next coverage .turbo .cache`.
- Six detection engines:
  - `secrets` — 30-rule subset adapted from gitleaks (AWS, GitHub PAT/OAuth/user/server/refresh, OpenAI legacy + project, Anthropic, Google AIza, Slack xox[bp], JWT, PEM/SSH private key, …).
  - `identity` — email, China mobile, E.164, macOS/Linux absolute home paths, SSH fingerprint.
  - `infra` — RFC1918 + Tailscale CGNAT (100.64/10) private IPs, `*.tail<id>.ts.net`, `*.lan`/`*.local`, private git remotes.
  - `business` — user-defined `forbidden_terms` from `shipcheck.config.json`.
  - `softNL` — Chinese first-person personal context in Markdown (info severity).
  - `binaries` — large publish assets (>50 KB) via magic-byte detection.
- `.shipcheckignore` with gitignore-style globs and inline `# rule:<id>` scoping.
- Reporters: stylish (eslint-flavored) and JSON to `.shipcheck/last-report.json` with tool version + git SHA + file manifest.
- `shipcheck init` to add `prepublishOnly` and seed `.shipcheckignore`.
- `--skip` writes a red bypass banner and appends to `.shipcheck/skips.log`.
- Vitest fixture suite (10 good + 10 bad fixtures, 22 cases).
- GitHub Actions CI on Node 20.

### Notes

- Day-1 spike validated rule design against real targets; see [`docs/spike-day1.md`](docs/spike-day1.md).
- The OpenProse round-table that produced this PRD is preserved at [`docs/discussion.md`](docs/discussion.md).

### Not in scope (v0.1)

Deferred to v0.2+: entropy heuristics, inline `// shipcheck-allow` comments, baseline/SARIF output, pre-commit hook, `--auto-fix`, gitleaks delegation.
