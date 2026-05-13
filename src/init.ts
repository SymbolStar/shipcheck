import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { exists, readJson } from './utils.js';

interface PackageJson {
  scripts?: Record<string, string>;
  [key: string]: unknown;
}

const template = `# shipcheck ignore rules\n# Gitignore-style patterns; append # rule:<id> to scope an allow rule.\n# fixtures/** # rule:secret.aws-access-key\n`;

function mergePrepublish(existing?: string): string {
  if (!existing) return 'shipcheck';
  if (existing.includes('shipcheck')) return existing;
  return `${existing} && shipcheck`;
}

export async function initProject(root: string): Promise<string[]> {
  const changed: string[] = [];
  const packagePath = path.join(root, 'package.json');
  if (!(await exists(packagePath))) throw new Error('package.json not found');
  const pkg = await readJson<PackageJson>(packagePath);
  pkg.scripts = pkg.scripts ?? {};
  const next = mergePrepublish(pkg.scripts.prepublishOnly);
  if (pkg.scripts.prepublishOnly !== next) {
    pkg.scripts.prepublishOnly = next;
    await writeFile(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);
    changed.push('Added scripts.prepublishOnly');
  }

  const ignorePath = path.join(root, '.shipcheckignore');
  if (!(await exists(ignorePath))) {
    await writeFile(ignorePath, template);
    changed.push('Wrote .shipcheckignore template');
  } else {
    const current = await readFile(ignorePath, 'utf8');
    if (!current.includes('rule:<id>')) {
      await writeFile(ignorePath, `${current.trimEnd()}\n\n${template}`);
      changed.push('Merged .shipcheckignore template');
    }
  }
  return changed;
}
