import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function toPosix(value: string): string {
  return value.split(path.sep).join('/');
}

export function parseSize(value: string): number {
  const match = /^(\d+(?:\.\d+)?)(b|kb|mb|gb)?$/i.exec(value.trim());
  if (!match) throw new Error(`Invalid size: ${value}`);
  const amount = Number(match[1]);
  const unit = (match[2] ?? 'b').toLowerCase();
  const scale = unit === 'gb' ? 1024 ** 3 : unit === 'mb' ? 1024 ** 2 : unit === 'kb' ? 1024 : 1;
  return Math.floor(amount * scale);
}

export async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, 'utf8')) as T;
}

export async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

export async function writeJson(file: string, data: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

export function gitSha(root: string): string | null {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

export function stableId(parts: string[]): string {
  return createHash('sha1').update(parts.join('\0')).digest('hex').slice(0, 12);
}

export function lineColumn(content: string, index: number): { line: number; column: number; snippet: string } {
  const before = content.slice(0, index);
  const line = before.split('\n').length;
  const lineStart = content.lastIndexOf('\n', index - 1) + 1;
  const lineEnd = content.indexOf('\n', index);
  const raw = content.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
  return { line, column: index - lineStart + 1, snippet: raw.trim().slice(0, 240) };
}

export function maskSnippet(snippet: string): string {
  if (snippet.length <= 16) return snippet;
  return `${snippet.slice(0, 8)}...${snippet.slice(-4)}`;
}

export function detectBinaryKind(buffer: Buffer, relPath: string): string | undefined {
  const ext = path.extname(relPath).toLowerCase();
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 4).toString('hex') === '504b0304') return 'zip';
  if (buffer.subarray(0, 4).toString() === '%PDF') return 'pdf';
  if (buffer.subarray(4, 8).toString() === 'ftyp') return 'mp4';
  if (['.png', '.jpg', '.jpeg', '.mp4', '.zip', '.pdf'].includes(ext)) return ext.slice(1).replace('jpeg', 'jpg');
  return undefined;
}
