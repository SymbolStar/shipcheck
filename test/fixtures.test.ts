import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { scan } from '../src/scanner.js';
import { secretRuleCount } from '../src/engines/secrets.js';

const root = path.resolve('fixtures');

async function scanFixture(kind: 'good' | 'bad', index: string) {
  return scan({
    root: path.join(root, kind, index),
    scanMode: 'dir',
    includeDeps: false,
    includeGit: false,
    maxSizeBytes: 10 * 1024 * 1024,
    useGitleaks: false,
    severityThreshold: 'high',
  });
}

describe('fixtures', () => {
  it('vendors at least 30 secret rules', () => {
    expect(secretRuleCount()).toBeGreaterThanOrEqual(30);
  });

  for (const index of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']) {
    it(`good/${index} has 0 findings`, async () => {
      const result = await scanFixture('good', index);
      expect(result.findings).toEqual([]);
    });

    it(`bad/${index} is caught`, async () => {
      const result = await scanFixture('bad', index);
      expect(result.findings.length).toBeGreaterThan(0);
    });
  }

  it('respects rule-scoped .shipcheckignore', async () => {
    const result = await scanFixture('bad', '10');
    expect(result.findings.some((finding) => finding.ruleId === 'identity.email')).toBe(false);
    expect(result.findings.some((finding) => finding.ruleId === 'identity.macos-home-path')).toBe(true);
  });
});
