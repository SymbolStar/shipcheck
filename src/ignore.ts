import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ignore from 'ignore';
import type { IgnoreMatcher } from './types.js';
import { exists } from './utils.js';

interface RuleScopedPattern {
  ruleId: string | null;
  matcher: ReturnType<typeof ignore>;
}

export async function loadShipcheckIgnore(root: string): Promise<IgnoreMatcher> {
  const file = path.join(root, '.shipcheckignore');
  const patterns: RuleScopedPattern[] = [];
  if (await exists(file)) {
    const lines = (await readFile(file, 'utf8')).split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const ruleMatch = /#\s*rule:([\w.-]+)/.exec(line);
      const pattern = line.replace(/#.*$/, '').trim();
      if (!pattern) continue;
      patterns.push({ ruleId: ruleMatch?.[1] ?? null, matcher: ignore().add(pattern) });
    }
  }
  return {
    ignores(filePath: string, ruleId: string): boolean {
      return patterns.some((entry) => (!entry.ruleId || entry.ruleId === ruleId) && entry.matcher.ignores(filePath));
    },
  };
}
