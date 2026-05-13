import { readFileSync } from 'node:fs';
import path from 'node:path';
import toml from 'toml';
import type { Engine } from '../types.js';
import { regexFindings } from '../finding.js';

interface SecretRule {
  id: string;
  description: string;
  regex: string;
}

const rulesPath = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../rules/gitleaks-subset.toml');

function loadRules(): SecretRule[] {
  const candidates = [rulesPath, path.resolve(process.cwd(), 'rules/gitleaks-subset.toml')];
  for (const candidate of candidates) {
    try {
      const parsed = toml.parse(readFileSync(candidate, 'utf8')) as { rules?: SecretRule[] };
      return parsed.rules ?? [];
    } catch {
      continue;
    }
  }
  return [];
}

const secretRules = loadRules();

function compileRule(regex: string): RegExp {
  let source = regex.replaceAll('\\"', '"');
  let flags = 'gu';
  if (source.startsWith('(?i)')) {
    source = source.slice(4);
    flags += 'i';
  }
  return new RegExp(source, flags);
}

export const secretsEngine: Engine = ({ content, file }) => {
  if (!content) return [];
  return secretRules.flatMap((rule) =>
    regexFindings({
      content,
      regex: compileRule(rule.regex),
      ruleId: rule.id,
      category: 'secrets',
      severity: 'critical',
      file: file.relPath,
      message: rule.description,
      mask: true,
    }),
  );
};

export function secretRuleCount(): number {
  return secretRules.length;
}
