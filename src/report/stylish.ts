import chalk from 'chalk';
import type { Finding, ScanResult, Severity } from '../types.js';

const colorBySeverity: Record<Severity, (value: string) => string> = {
  critical: chalk.red.bold,
  high: chalk.red,
  medium: chalk.yellow,
  warn: chalk.magenta,
  info: chalk.blue,
};

function groupByFile(findings: Finding[]): Map<string, Finding[]> {
  const map = new Map<string, Finding[]>();
  for (const finding of findings) {
    map.set(finding.file, [...(map.get(finding.file) ?? []), finding]);
  }
  return map;
}

export function stylish(result: ScanResult): string {
  if (!result.findings.length) return chalk.green('✔ shipcheck found no findings');
  const counts = result.findings.reduce<Record<string, number>>((acc, finding) => {
    acc[finding.severity] = (acc[finding.severity] ?? 0) + 1;
    return acc;
  }, {});
  const summary = ['critical', 'high', 'medium', 'warn', 'info']
    .filter((severity) => counts[severity])
    .map((severity) => `${counts[severity]} ${severity}`)
    .join(', ');
  const lines = [chalk.red(`✖ ${summary}`), ''];
  for (const [file, findings] of groupByFile(result.findings)) {
    lines.push(chalk.underline(file));
    for (const finding of findings) {
      const color = colorBySeverity[finding.severity];
      lines.push(
        `  ${finding.line}:${finding.column}  ${color(finding.severity.padEnd(8))} ${finding.category.padEnd(8)} ${finding.message}  ${chalk.dim(finding.ruleId)} ${chalk.dim(finding.id)}`,
      );
      if (finding.snippet) lines.push(chalk.dim(`    ${finding.snippet}`));
      lines.push(chalk.dim('    hint: (a) allow  (b) remove  (c) replace with placeholder'));
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
