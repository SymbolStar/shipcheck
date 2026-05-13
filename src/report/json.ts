import path from 'node:path';
import type { ScanResult } from '../types.js';
import { writeJson } from '../utils.js';

export async function writeJsonReport(result: ScanResult): Promise<string> {
  const file = path.join(result.root, '.shipcheck', 'last-report.json');
  await writeJson(file, {
    tool: { name: '@symbolstar/shipcheck', version: result.toolVersion },
    gitSha: result.gitSha,
    files: result.files.map((entry) => ({ file: entry.relPath, size: entry.size, binaryKind: entry.binaryKind })),
    findings: result.findings,
  });
  return file;
}
