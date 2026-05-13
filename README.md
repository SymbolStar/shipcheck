# shipcheck

`shipcheck` is a best-effort pre-publish PII and secret check for npm packages and local repos; it does not replace manual review, a full secret scanner, or security auditing.

```bash
npx @symbolstar/shipcheck
```

By default, `shipcheck` scans the files that would be published from an npm package using a static package manifest approximation. Use directory mode for generic repos or OpenClaw skills:

```bash
shipcheck --scan-mode=dir ./path/to/repo
```

## Commands

```bash
shipcheck [path]
shipcheck init
shipcheck --allow <finding-id>
shipcheck --scan-mode=dir|npm
shipcheck --format=stylish|json
shipcheck --severity-threshold=high
shipcheck --include-deps --include-git
shipcheck --max-size=10MB
shipcheck --skip
```

Exit codes follow the eslint shape: `0` clean, `1` blocking findings, `2` tool error.

## Ignore Rules

Create `.shipcheckignore` with gitignore-style patterns. Add `# rule:<id>` to ignore only one rule for matching paths.

```gitignore
CHANGELOG.md
fixtures/** # rule:secret.aws-access-key
```

## Reports

Stylish output is the default. JSON output writes `.shipcheck/last-report.json` with tool version, git SHA, file list, and findings.

## Roadmap

v0.2 will integrate gitleaks for expanded secret scanning.
