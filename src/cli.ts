import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import chalk from 'chalk';
import { Command } from 'commander';
import { appendAllow } from './allow.js';
import { initProject } from './init.js';
import { writeJsonReport } from './report/json.js';
import { stylish } from './report/stylish.js';
import { scan } from './scanner.js';
import { recordSkip } from './skip.js';
import { isBlocking, type Severity } from './types.js';
import { parseSize } from './utils.js';
import packageJson from '../package.json' with { type: 'json' };

const severities = ['critical', 'high', 'medium', 'warn', 'info'] as const;

async function main() {
  const program = new Command();
  program
    .name('shipcheck')
    .description('Best-effort pre-publish PII and secret check')
    .version(packageJson.version)
    .argument('[path]', 'path to scan', '.')
    .option('--allow <finding-id>', 'append an allow entry for a finding')
    .option('--use-gitleaks', 'reserved: delegate secrets to local gitleaks when available')
    .option('--scan-mode <mode>', 'npm or dir', 'npm')
    .option('--format <format>', 'stylish or json', 'stylish')
    .option('--severity-threshold <severity>', 'minimum blocking severity', 'high')
    .option('--include-deps', 'include node_modules')
    .option('--include-git', 'include .git')
    .option('--max-size <size>', 'max content scan file size', '10MB')
    .option('--skip', 'skip scan and log the bypass')
    .action(async (target, options) => {
      const root = path.resolve(target);
      if (options.skip || process.env.SHIPCHECK_SKIP === '1') {
        console.log(await recordSkip(root));
        process.exitCode = 0;
        return;
      }
      if (options.allow) {
        const rl = createInterface({ input, output });
        const reason = await rl.question('Reason for allow: ');
        rl.close();
        await appendAllow(root, options.allow, reason);
        console.log(chalk.green(`✔ Added allow record for ${options.allow}`));
        return;
      }
      if (!['npm', 'dir'].includes(options.scanMode)) throw new Error('--scan-mode must be npm or dir');
      if (!['stylish', 'json'].includes(options.format)) throw new Error('--format must be stylish or json');
      if (!severities.includes(options.severityThreshold)) throw new Error('--severity-threshold is invalid');
      if (options.useGitleaks) {
        console.error(chalk.yellow('--use-gitleaks is accepted in v0.1; built-in secret rules are used if delegation is unavailable.'));
      }
      const result = await scan({
        root,
        scanMode: options.scanMode,
        includeDeps: Boolean(options.includeDeps),
        includeGit: Boolean(options.includeGit),
        maxSizeBytes: parseSize(options.maxSize),
        useGitleaks: Boolean(options.useGitleaks),
        severityThreshold: options.severityThreshold as Severity,
      });
      if (options.format === 'json') {
        const file = await writeJsonReport(result);
        console.log(`Wrote ${file}`);
      } else {
        console.log(stylish(result));
      }
      process.exitCode = result.findings.some((finding) => isBlocking(finding.severity, options.severityThreshold as Severity)) ? 1 : 0;
    });

  program.command('init').description('add prepublishOnly and .shipcheckignore').action(async () => {
    const changes = await initProject(process.cwd());
    for (const change of changes) console.log(chalk.green(`✔ ${change}`));
    if (!changes.length) console.log(chalk.green('✔ shipcheck already initialized'));
  });

  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error(chalk.red(error instanceof Error ? error.message : String(error)));
    process.exitCode = 2;
  }
}

await main();
