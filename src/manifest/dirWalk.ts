import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import ignore from 'ignore';
import type { ManifestFile } from '../types.js';
import { toPosix } from '../utils.js';

const DEFAULT_EXCLUDES = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.turbo', '.cache'];

export interface WalkOptions {
  includeDeps: boolean;
  includeGit: boolean;
  extraIgnores?: string[];
}

export async function walkDir(root: string, options: WalkOptions): Promise<ManifestFile[]> {
  const ig = ignore();
  const excludes = DEFAULT_EXCLUDES.filter((entry) => {
    if (entry === 'node_modules') return !options.includeDeps;
    if (entry === '.git') return !options.includeGit;
    return true;
  });
  ig.add(excludes.map((entry) => `${entry}/`));
  if (options.extraIgnores?.length) ig.add(options.extraIgnores);

  const files: ManifestFile[] = [];

  async function visit(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const absPath = path.join(dir, entry.name);
      const relPath = toPosix(path.relative(root, absPath));
      if (!relPath || ig.ignores(entry.isDirectory() ? `${relPath}/` : relPath)) continue;
      if (entry.isDirectory()) {
        await visit(absPath);
      } else if (entry.isFile()) {
        const info = await stat(absPath);
        files.push({ absPath, relPath, size: info.size });
      }
    }
  }

  await visit(root);
  return files.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

export { DEFAULT_EXCLUDES };
