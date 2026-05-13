export type Severity = 'critical' | 'high' | 'medium' | 'warn' | 'info';

export type Category = 'secrets' | 'identity' | 'infra' | 'business' | 'softNL' | 'binaries';

export interface ManifestFile {
  absPath: string;
  relPath: string;
  size: number;
  binaryKind?: string;
}

export interface Finding {
  id: string;
  ruleId: string;
  category: Category;
  severity: Severity;
  file: string;
  line: number;
  column: number;
  message: string;
  snippet: string;
  severityMasked: boolean;
}

export interface EngineContext {
  root: string;
  file: ManifestFile;
  content?: string;
  config: ShipcheckConfig;
}

export interface ShipcheckConfig {
  forbidden_terms: string[];
}

export interface ScanOptions {
  root: string;
  scanMode: 'npm' | 'dir';
  includeDeps: boolean;
  includeGit: boolean;
  maxSizeBytes: number;
  useGitleaks: boolean;
  severityThreshold: Severity;
}

export interface ScanResult {
  root: string;
  files: ManifestFile[];
  findings: Finding[];
  toolVersion: string;
  gitSha: string | null;
}

export interface IgnoreMatcher {
  ignores(file: string, ruleId: string): boolean;
}

export type Engine = (ctx: EngineContext) => Finding[];

export const severityRank: Record<Severity, number> = {
  info: 0,
  warn: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function isBlocking(severity: Severity, threshold: Severity): boolean {
  return severityRank[severity] >= severityRank[threshold];
}
