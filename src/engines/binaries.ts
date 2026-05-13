import type { Engine } from '../types.js';
import { stableId } from '../utils.js';

const BINARY_WARN_SIZE = 50 * 1024;

export const binariesEngine: Engine = ({ file }) => {
  if (!file.binaryKind || file.size <= BINARY_WARN_SIZE) return [];
  return [
    {
      id: stableId([file.relPath, 'binaries.large-publish-asset', String(file.size)]),
      ruleId: 'binaries.large-publish-asset',
      category: 'binaries',
      severity: 'warn',
      file: file.relPath,
      line: 1,
      column: 1,
      message: `Large ${file.binaryKind} file in publish set (${Math.round(file.size / 1024)} KB)`,
      snippet: '',
      severityMasked: false,
    },
  ];
};
