import type { Category, Finding, Severity } from './types.js';
import { lineColumn, maskSnippet, stableId } from './utils.js';

export function makeFinding(args: {
  content: string;
  index: number;
  ruleId: string;
  category: Category;
  severity: Severity;
  file: string;
  message: string;
  mask?: boolean;
}): Finding {
  const location = lineColumn(args.content, args.index);
  const snippet = args.mask ? maskSnippet(location.snippet) : location.snippet;
  return {
    id: stableId([args.file, args.ruleId, String(location.line), location.snippet]),
    ruleId: args.ruleId,
    category: args.category,
    severity: args.severity,
    file: args.file,
    line: location.line,
    column: location.column,
    message: args.message,
    snippet,
    severityMasked: Boolean(args.mask),
  };
}

export function regexFindings(args: {
  content: string;
  regex: RegExp;
  ruleId: string;
  category: Category;
  severity: Severity;
  file: string;
  message: string;
  mask?: boolean;
}): Finding[] {
  const findings: Finding[] = [];
  const regex = new RegExp(args.regex.source, args.regex.flags.includes('g') ? args.regex.flags : `${args.regex.flags}g`);
  for (const match of args.content.matchAll(regex)) {
    findings.push(makeFinding({ ...args, index: match.index ?? 0 }));
  }
  return findings;
}
