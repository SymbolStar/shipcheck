import { appendFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import chalk from 'chalk';
import { gitSha } from './utils.js';

export async function recordSkip(root: string): Promise<string> {
  const dir = path.join(root, '.shipcheck');
  await mkdir(dir, { recursive: true });
  const line = `${new Date().toISOString()} sha=${gitSha(root) ?? 'none'} user=${os.userInfo().username}\n`;
  await appendFile(path.join(dir, 'skips.log'), line);
  return chalk.bgRed.white.bold(' SHIPCHECK SKIPPED: this publish skipped shipcheck and was logged. ');
}
