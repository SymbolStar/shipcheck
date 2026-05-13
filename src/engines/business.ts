import type { Engine } from '../types.js';
import { makeFinding } from '../finding.js';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const businessEngine: Engine = ({ content, file, config }) => {
  if (file.relPath === 'shipcheck.config.json') return [];
  if (!content || !config.forbidden_terms.length) return [];
  return config.forbidden_terms.flatMap((term) => {
    const regex = new RegExp(escapeRegExp(term), 'giu');
    return [...content.matchAll(regex)].map((match) =>
      makeFinding({
        content,
        index: match.index ?? 0,
        ruleId: 'business.forbidden-term',
        category: 'business',
        severity: 'medium',
        file: file.relPath,
        message: `Forbidden term: ${term}`,
      }),
    );
  });
};
