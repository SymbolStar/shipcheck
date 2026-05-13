# share-safe-scan — 设计讨论结论

> 多视角圆桌讨论：moderator + product_strategist + market_analyst + contrarian + synthesizer
> 话题：设计一个 OpenClaw skill（暂名 `share-safe-scan`），用来在发布前扫描准备 share
> 出去的 npm 包 / clawhub skill / GitHub repo，检测是否包含个人信息泄漏。
>
> 约束：Scott 是单人开发者，PRD 要可一周内落地。
>
> 运行：OpenProse VM（discuss.prose）·　run id `20260513-152603-894b01`

---

## 🎯 该做什么（高置信）

### 1. 范围：v0.1 只针对「npm 包发布场景」
- **入口**：`share-safe-scan [path]`，默认把目标目录视作一个待发布的 npm 包，按 `package.json` 的 `files` 字段 + `.npmignore` + `.gitignore` 计算「将被 publish 的文件清单」（等价于 `npm pack --dry-run` 的列表，但不真去 install）。
- **clawhub / 通用 repo**：v0.1 不专门做，落到 fallback「目录扫描 + 默认排除 `node_modules .git dist build .next coverage`」即可。
- **不进 `node_modules`、不进 `.git`**（默认）；提供 `--include-deps`、`--include-git` 让进阶用户开启。
- **理由**：三方共识。三对象同做必崩；npm 是不可撤销 + 流量最大。

### 2. 检测分类：分 4 类，每类带 severity
| 类 | 例子 | severity | v0.1? |
|---|---|---|---|
| **secrets** | AWS/GCP/GitHub/OpenAI/Anthropic token、private key block | `critical`（阻塞） | ✅ |
| **identity** | 邮箱、手机号、`/Users/<name>` 绝对路径、SSH key fingerprint | `high`（阻塞） | ✅ |
| **infra** | 内网 IP、`*.tail<xxx>.ts.net`、`*.lan/.local` 主机名、私有 git remote URL | `high`（阻塞） | ✅ |
| **business** | 用户配置的 `forbidden_terms`（公司名/客户名/项目代号） | `medium`（默认阻塞，可调） | ✅ |
| **soft / NL** | 中文自然语言一人称段落（"我家"/"我老板"/"昨天"…）出现在 `*.md` | `info`（**不阻塞**，仅标记） | ✅（差异化） |
| **binaries** | 大于 50KB 的 png/mp4/zip 出现在发布清单 | `warn`（提示确认） | ✅ |
| entropy / verified-secret | — | — | ❌ v0.2 |

### 3. 规则引擎：复用 gitleaks toml + 内置极简引擎
- 默认走**内置 30 条精选 secret 规则**（从 gitleaks `config/gitleaks.toml` 提取最高信号子集，MIT 兼容），加自研的 identity/infra/business/soft 规则。零外部依赖。
- 提供 `--use-gitleaks` 选项：检测到本机有 `gitleaks` 时委托它跑 secrets 部分（替代内置规则），share-safe-scan 仍负责其它类。
- **不做 entropy**（v0.1）。

### 4. 白名单：单一机制 — `.sharesafeignore`
- 语法：gitignore 风格（glob），行尾可选 `# rule:<id>` 限定只忽略某条规则（不写 = 整行忽略）。
- **不做** inline 注释（v0.2 再加）；不做 baseline hash 文件。
- 当用户用 `--allow` 交互式加白名单时，CLI 自动把这一行写进 `.sharesafeignore` 并附 `# reason: <用户输入>` 注释，便于以后 review。

### 5. 输出格式
- 终端：彩色 stylish（仿 eslint），按文件聚合，每条 finding 给 **3 个选项 hint**：`(a) allow  (b) remove  (c) replace with placeholder`。
- `--format=json` → 写 `.share-safe/last-report.json`，包含：tool version、git commit sha、文件列表、findings 数组。
- `--format=sarif` → v0.2。
- **退出码**：`0` 干净 / `1` 有 critical/high finding / `2` 工具自身错误。medium/business 默认进 `1`，可通过 `--severity-threshold` 调整。

### 6. 集成点：CLI 为主，钩子为辅
- **默认入口**：手动 `npx @openclaw/share-safe-scan`（或装为 OpenClaw skill 后 agent 调用）。
- **`share-safe-scan init`**：一键写入 `package.json` 的 `scripts.prepublishOnly`、生成空 `.sharesafeignore`、生成 README 段落。
- **不做** clawhub publish 服务端钩子（v0.2，等 clawhub 准备好）。
- **不做** git pre-commit（commit ≠ publish，强行做会被 `--no-verify` 绕过）。

### 7. 信任与防 self-bypass
- 跑过 `--skip` / `SHARE_SAFE_SKIP=1` 时，CLI 会**显眼提示**「本次发布跳过 share-safe-scan，记录在 `.share-safe/skips.log`」并把记录提交到 npm publish 前置日志。让 skip 留痕，不无声放过。
- README + CLI banner 必须明确：**「best-effort，不替代人工 review」**。

### 8. 测试与发布
- 自带 `fixtures/`：~20 个 known-good 和 known-bad 微型包（含真实 OpenClaw skill 模板的 anonymized 版本）。
- CI（GitHub Actions）：跑 fixture 全过 + lint + tsc，绿了才允许 release。
- 自己 dogfood：用 share-safe-scan 扫 share-safe-scan 自己的包。

---

## ⚠️ 不该做什么（高置信）

1. **不要 v0.1 同时支持 npm + clawhub + repo 三种发布对象** — manifest 模型不一致，必半成品。先 npm，其它走 fallback。
2. **不要自研一套 secrets 规则库** — 一定不如 gitleaks。复用其 toml 子集 + 可选 shell-out。
3. **不要把 entropy 检测放进 v0.1** — 在 prompt/中文/JSON 混合内容上误报爆炸；调参成本远大于价值。
4. **不要做 GitHub Action / VS Code 插件 / GUI** — 维护黑洞，单人不可持续。
5. **不要承诺「零漏报 / 100% 安全」** — 文案要主动降预期；一次出事损害的是 OpenClaw 的口碑。
6. **不要给 `.sharesafeignore` 加复杂 schema**（YAML/INI/JSON）— 它越简单，被滥用为「全 ignore」的概率越低。
7. **不要做 git pre-commit hook**（v0.1） — 用户会 `--no-verify`，且 commit 不等于 publish。
8. **不要把 inline allow 注释作为 v0.1 必备** — 跨 md/json/yaml/env 解析成本太高。

---

## ❓ 待验证假设（需更多数据 / 一周内做小实验）

1. **「npm pack 视角」可行性**：能否仅靠静态解析 `package.json` + `.npmignore` 不 install 就准确得出文件清单？需要在 5–10 个真实包上对照 `npm pack --dry-run` 结果，差异率 < 5% 才算 OK。否则就要降级为「裸目录 + 默认排除」。
2. **gitleaks toml 抽取的「最高信号 30 条」是否真的够**：拿历史 npm 投毒事件 / Scott 自己仓库做回放，看召回率。如果 < 70%，需要扩到 50 条。
3. **中文自然语言「软泄漏」探测**：一人称 + 关系词的简单规则在 OpenClaw skill 实际语料上的精确率/召回率未知。建议先做成 `info` 级、收集 1 个月 false 数据后再决定要不要默认开启。
4. **Scott 自己的 skip 行为**：上线 2 周后看 `.share-safe/skips.log`，如果自 skip ≥ 30%，说明 fix UX 不够好，需要加自动修复（如 `--auto-fix` 把绝对路径替换为 `$HOME`）。
5. **clawhub publish 钩子时机**：clawhub 团队（= Scott 自己）多久能准备好服务端 hook 接口？若 < 1 个月，v0.2 直接做；否则把它作为外部条件等。

---

## 📋 下一步行动建议（3 条以内，可立即执行）

### Action 1：48 小时内出一个 spike
建一个 `share-safe-scan` 仓库，写一个**纯目录扫描 + 6 条 regex** 的最小 prototype（secrets 抓 AWS/GitHub/OpenAI 三种，identity 抓 `/Users/<name>` + 邮箱），对 Scott 现有的 5 个 OpenClaw skill 跑一遍，看真实仓库里能抓出多少东西、多少误报。**这一步决定项目存废**：如果跑 5 个仓库 0 finding，说明问题不存在；如果误报 > 50%，说明设计要重做。

### Action 2：如果 spike 通过，按本 PRD 实现 v0.1（剩余 5 天）
- Day 3：vendor gitleaks toml 子集 + 写引擎 + 4 类规则（含 NL soft 信号）
- Day 4：`.sharesafeignore` 解析 + CLI UX + JSON report
- Day 5：`init` 子命令 + 20 个 fixture + GH Actions CI
- Day 6：dogfood：扫自己 + 扫 5 个 OpenClaw 仓库 + README
- Day 7：发布到 npm + clawhub，自己接进 OpenClaw skill 列表

### Action 3：发布同步发一篇短 blog
**「我差点把家里 IP 发到 npm」**（Scott 风格的小故事 + 工具介绍）。这是当前阶段最有效的 distribution，零成本，且能反向验证文案是否能让用户准确理解「这是 PII 体检，不是审计」。如果 blog 反馈中有人误以为「是 secret scanner 替代品」，立刻调整 README 第一段。

---

_Generated by OpenProse VM · discuss.prose · run `20260513-152603-894b01`_
_Trace: `~/.openclaw/workspace/.prose/runs/20260513-152603-894b01/`_
