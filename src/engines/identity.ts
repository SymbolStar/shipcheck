import type { Engine } from '../types.js';
import { regexFindings } from '../finding.js';

const rules = [
  {
    ruleId: 'identity.email',
    message: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu,
  },
  {
    ruleId: 'identity.china-mobile',
    message: 'China mobile phone number',
    regex: /(?<!\d)(?:\+?86[- ]?)?1[3-9]\d{9}(?!\d)/gu,
  },
  {
    ruleId: 'identity.e164-phone',
    message: 'E.164 phone number',
    regex: /(?<!\d)\+[1-9]\d{7,14}(?!\d)/gu,
  },
  {
    ruleId: 'identity.macos-home-path',
    message: 'macOS home absolute path',
    regex: /\/Users\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+){0,8}/gu,
  },
  {
    ruleId: 'identity.linux-home-path',
    message: 'Linux home absolute path',
    regex: /\/home\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+){0,8}/gu,
  },
  {
    ruleId: 'identity.ssh-fingerprint',
    message: 'SSH fingerprint',
    regex: /\b(?:SHA256:[A-Za-z0-9+/]{32,}={0,2}|(?:[0-9a-f]{2}:){15}[0-9a-f]{2})\b/giu,
  },
];

export const identityEngine: Engine = ({ content, file }) => {
  if (!content) return [];
  return rules.flatMap((rule) =>
    regexFindings({
      content,
      regex: rule.regex,
      ruleId: rule.ruleId,
      category: 'identity',
      severity: 'high',
      file: file.relPath,
      message: rule.message,
      mask: rule.ruleId.includes('phone') || rule.ruleId.includes('email'),
    }),
  );
};
