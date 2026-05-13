import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ignore from 'ignore';
import { walkDir } from './dirWalk.js';
import type { ManifestFile } from '../types.js';
import { exists, readJson } from '../utils.js';

interface PackageJson {
  files?: string[];
  main?: string;
  bin?: string | Record<string, string>;
}

const ALWAYS_INCLUDE = ['package.json', 'README', 'README.md', 'LICENSE', 'LICENCE'];

async function readIgnoreFile(file: string): Promise<string[]> {
  if (!(await exists(file))) return [];
  return (await readFile(file, 'utf8')).split(/\r?\n/).filter(Boolean);
}

function npmFilePatterns(pkg: PackageJson): string[] {
  const patterns = [...ALWAYS_INCLUDE];
  if (pkg.main) patterns.push(pkg.main);
  if (typeof pkg.bin === 'string') patterns.push(pkg.bin);
  if (pkg.bin && typeof pkg.bin === 'object') patterns.push(...Object.values(pkg.bin));
  if (pkg.files?.length) {
    for (const entry of pkg.files) {
      patterns.push(entry, entry.endsWith('/') ? `${entry}**` : `${entry}/**`);
    }
  }
  return patterns;
}

export async function npmPackFiles(root: string, includeDeps: boolean, includeGit: boolean): Promise<ManifestFile[]> {
  const packagePath = path.join(root, 'package.json');
  if (!(await exists(packagePath))) throw new Error('package.json not found; use --scan-mode=dir for generic repos');
  const pkg = await readJson<PackageJson>(packagePath);
  const npmignore = await readIgnoreFile(path.join(root, '.npmignore'));
  const gitignore = npmignore.length ? [] : await readIgnoreFile(path.join(root, '.gitignore'));
  const allFiles = await walkDir(root, { includeDeps, includeGit, extraIgnores: [...npmignore, ...gitignore] });

  if (!pkg.files?.length) return allFiles;

  const include = ignore().add(npmFilePatterns(pkg));
  return allFiles.filter((file) => include.ignores(file.relPath));
}
