import path from 'node:path';
import type { ShipcheckConfig } from './types.js';
import { exists, readJson } from './utils.js';

export async function loadConfig(root: string): Promise<ShipcheckConfig> {
  const file = path.join(root, 'shipcheck.config.json');
  if (!(await exists(file))) return { forbidden_terms: [] };
  const raw = await readJson<Partial<ShipcheckConfig>>(file);
  return { forbidden_terms: Array.isArray(raw.forbidden_terms) ? raw.forbidden_terms.map(String) : [] };
}
