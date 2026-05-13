import type { Engine } from '../types.js';
import { makeFinding, regexFindings } from '../finding.js';

function privateIpFindings(content: string, file: string) {
  const findings = [];
  const regex = /\b(?:(10)\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})|(172)\.(1[6-9]|2\d|3[01])\.(\d{1,3})\.(\d{1,3})|(192)\.168\.(\d{1,3})\.(\d{1,3})|(100)\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.(\d{1,3})\.(\d{1,3}))\b/gu;
  for (const match of content.matchAll(regex)) {
    const ip = match[0];
    const octets = ip.split('.').map(Number);
    if (octets.every((part) => part >= 0 && part <= 255)) {
      findings.push(
        makeFinding({
          content,
          index: match.index ?? 0,
          ruleId: ip.startsWith('100.') ? 'infra.tailscale-ip' : 'infra.private-ip',
          category: 'infra',
          severity: 'high',
          file,
          message: ip.startsWith('100.') ? 'Tailscale CGNAT IP address' : 'Private network IP address',
        }),
      );
    }
  }
  return findings;
}

const rules = [
  {
    ruleId: 'infra.tailscale-hostname',
    message: 'Tailscale ts.net hostname',
    regex: /\b[A-Za-z0-9.-]+\.tail[A-Za-z0-9-]*\.ts\.net\b/giu,
  },
  {
    ruleId: 'infra.local-hostname',
    message: 'Local network hostname',
    regex: /\b[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:lan|local)\b/giu,
  },
  {
    ruleId: 'infra.private-git-remote',
    message: 'Private git remote URL',
    regex: /(?:git@|https?:\/\/)(?:github\.com[:/][^\s]+\/(?:private|internal|Symbolstarx|clawd)[^\s]*|gitlab\.(?:lan|local)[^\s]*|[A-Za-z0-9.-]+\.(?:lan|local)[:/][^\s]+)/giu,
  },
];

export const infraEngine: Engine = ({ content, file }) => {
  if (!content) return [];
  return [
    ...privateIpFindings(content, file.relPath),
    ...rules.flatMap((rule) =>
      regexFindings({
        content,
        regex: rule.regex,
        ruleId: rule.ruleId,
        category: 'infra',
        severity: 'high',
        file: file.relPath,
        message: rule.message,
      }),
    ),
  ];
};
