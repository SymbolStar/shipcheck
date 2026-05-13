import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import type { Finding } from './types.js';
import { readJson } from './utils.js';

export async function appendAllow(root: string, findingId: string, reason: string): Promise<void> {
  const report = await readJson<{ findings: Finding[] }>(path.join(root, '.shipcheck', 'last-report.json'));
  const finding = report.findings.find((entry) => entry.id === findingId);
  if (!finding) throw new Error(`Finding not found in .shipcheck/last-report.json: ${findingId}`);
  const line = `${finding.file} # rule:${finding.ruleId} # reason: ${reason || 'not provided'}\n`;
  await appendFile(path.join(root, '.shipcheckignore'), line);
}
