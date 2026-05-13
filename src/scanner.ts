import { readFile } from 'node:fs/promises';
import { npmPackFiles } from './manifest/npmPack.js';
import { walkDir } from './manifest/dirWalk.js';
import { loadShipcheckIgnore } from './ignore.js';
import { loadConfig } from './config.js';
import { binariesEngine } from './engines/binaries.js';
import { businessEngine } from './engines/business.js';
import { identityEngine } from './engines/identity.js';
import { infraEngine } from './engines/infra.js';
import { secretsEngine } from './engines/secrets.js';
import { softNLEngine } from './engines/softNL.js';
import type { Engine, Finding, ManifestFile, ScanOptions, ScanResult } from './types.js';
import { detectBinaryKind, gitSha } from './utils.js';
import packageJson from '../package.json' with { type: 'json' };

const contentEngines: Engine[] = [secretsEngine, identityEngine, infraEngine, businessEngine, softNLEngine];
const allEngines: Engine[] = [...contentEngines, binariesEngine];

async function classifyBinary(file: ManifestFile): Promise<ManifestFile> {
  const header = await readFile(file.absPath).then((buffer) => buffer.subarray(0, 512));
  return { ...file, binaryKind: detectBinaryKind(header, file.relPath) };
}

async function readContent(file: ManifestFile, maxSizeBytes: number): Promise<string | undefined> {
  if (file.binaryKind || file.size > maxSizeBytes) return undefined;
  const buffer = await readFile(file.absPath);
  if (buffer.includes(0)) return undefined;
  return buffer.toString('utf8');
}

export async function scan(options: ScanOptions): Promise<ScanResult> {
  const config = await loadConfig(options.root);
  const ignore = await loadShipcheckIgnore(options.root);
  const manifest =
    options.scanMode === 'npm'
      ? await npmPackFiles(options.root, options.includeDeps, options.includeGit)
      : await walkDir(options.root, { includeDeps: options.includeDeps, includeGit: options.includeGit });
  const files = await Promise.all(manifest.map(classifyBinary));
  const findings: Finding[] = [];

  for (const file of files) {
    const content = await readContent(file, options.maxSizeBytes);
    for (const engine of allEngines) {
      const produced = engine({ root: options.root, file, content, config });
      findings.push(...produced.filter((finding) => !ignore.ignores(finding.file, finding.ruleId)));
    }
  }

  return {
    root: options.root,
    files,
    findings,
    toolVersion: packageJson.version,
    gitSha: gitSha(options.root),
  };
}
