import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import type { Finding } from './types.js';
import { exists, readJson } from './utils.js';

export async function appendAllow(root: string, findingId: string, reason: string): Promise<void> {
  const reportPath = path.join(root, '.shipcheck', 'last-report.json');
  if (!(await exists(reportPath))) {
    throw new Error("No report found. Run 'shipcheck --format=json' first to generate .shipcheck/last-report.json");
  }
  const report = await readJson<{ findings: Finding[] }>(reportPath);
  const finding = report.findings.find((entry) => entry.id === findingId);
  if (!finding) throw new Error(`Finding not found in .shipcheck/last-report.json: ${findingId}`);
  const line = `${finding.file} # rule:${finding.ruleId} # reason: ${reason || 'not provided'}\n`;
  await appendFile(path.join(root, '.shipcheckignore'), line);
}
