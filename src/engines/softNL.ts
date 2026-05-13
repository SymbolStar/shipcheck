import path from 'node:path';
import type { Engine } from '../types.js';
import { makeFinding } from '../finding.js';

const firstPerson = /(我|我们|本人|我家|我老板|我同事|昨天|今天|Scott)/u;
const relation = /(家|老板|同事|客户|朋友|手机|邮箱|地址|昨天|真实|私有)/u;

export const softNLEngine: Engine = ({ content, file }) => {
  if (!content || path.extname(file.relPath).toLowerCase() !== '.md') return [];
  const findings = [];
  let offset = 0;
  for (const line of content.split(/\n/)) {
    if (/[\u4e00-\u9fff]/u.test(line) && firstPerson.test(line) && relation.test(line)) {
      findings.push(
        makeFinding({
          content,
          index: offset,
          ruleId: 'soft-nl.chinese-first-person',
          category: 'softNL',
          severity: 'info',
          file: file.relPath,
          message: 'Chinese first-person personal context in Markdown',
        }),
      );
    }
    offset += line.length + 1;
  }
  return findings;
};
