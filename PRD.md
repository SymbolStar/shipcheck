# shipcheck — PRD v1

> 旧代号：`share-safe-scan`（2026-05-13 改名为 `shipcheck`，npm scope `@symbolstar/shipcheck`）

> 单人开发者发布前 PII / 敏感信息体检工具。
> 状态：v0.1 设计冻结，可开工。
> 拍板人：Scott（SymbolStar）
> 决策依据：`shipcheck-discussion.md`（OpenProse 圆桌 run `20260513-152603-894b01`）
> 更新：2026-05-13

---

## 1. 目标 & 非目标

**目标**：在 `npm publish` / `clawhub publish` / 推公开 GitHub repo **之前**，本机一键扫一遍，把绝对路径、内网 IP、邮箱、API key、内部项目代号这种「发出去就丢人 / 不可撤销」的东西挡在门外。

**非目标**：
- ❌ 不是 secret scanner 替代品（gitleaks/trufflehog 仍然管「历史 git 提交里的密钥」这件事）
- ❌ 不是审计 / 合规工具（best-effort，README 必须说清「不替代人工 review」）
- ❌ 不是运行时拦截器（不 hook npm，不改 .git）
- ❌ 不是供应链安全（package 依赖 CVE 之类不归我管）

---

## 2. 核心场景

```bash
# 场景 A：npm 包发布前手动跑一次
$ cd my-npm-pkg
$ npx @symbolstar/shipcheck
✖ 3 critical, 1 high, 2 info
  src/config.ts:14   identity   /Users/symbolstar/...
  src/index.ts:88    secret     AWS access key (AKIA…)
  README.md:21       infra      100.64.x.x (Tailscale)
exit 1

# 场景 B：装进 prepublishOnly（一次性配置）
$ npx @symbolstar/shipcheck init
✔ Added "prepublishOnly": "shipcheck"
✔ Wrote .shipcheckignore template

# 场景 C：OpenClaw agent 发布 clawhub skill 前自检
agent$ bash -c 'cd ~/.openclaw/workspace/skills/xcode-cache-cleaner && shipcheck'
```

---

## 3. 功能范围

### 3.1 扫描目标

**默认入口**：`shipcheck [path]`，按 npm publish 视角算文件清单。

| 项 | 默认 | 覆盖参数 |
|---|---|---|
| 文件清单来源 | `package.json` 的 `files` + `.npmignore` + `.gitignore` 静态解析（等价于 `npm pack --dry-run`，但不走 npm） | `--scan-mode=dir` 退化为纯目录扫 |
| `node_modules` | ❌ 不进 | `--include-deps` |
| `.git` | ❌ 不进 | `--include-git` |
| 默认排除 | `node_modules .git dist build .next coverage .turbo .cache` | `.shipcheckignore` |
| 文件大小上限 | 10 MB（超过直接 skip 内容扫描，仅记入 binaries 类） | `--max-size` |
| 二进制 | 头部 magic 嗅探，跳过内容扫描，仍登记体积 | — |
| clawhub skill / 通用 repo | 走 fallback dir 模式（`--scan-mode=dir`） | — |

### 3.2 检测类别

| 类 | 例子 | severity | 默认阻塞 | v0.1 |
|---|---|---|---|---|
| **secrets** | AWS/GCP/GitHub/OpenAI/Anthropic token、`-----BEGIN * PRIVATE KEY-----` | `critical` | ✅ | ✅ |
| **identity** | 邮箱、手机号、`/Users/<name>` 绝对路径、SSH key fingerprint | `high` | ✅ | ✅ |
| **infra** | 内网 IP（10/8、172.16/12、192.168/16、100.64/10 Tailscale CGNAT）、`*.tail<xxx>.ts.net`、`*.lan/.local`、私有 git remote URL | `high` | ✅ | ✅ |
| **business** | 用户配置的 `forbidden_terms`（公司名 / 客户名 / 内部项目代号 / 真机 UDID 字符串） | `medium` | ✅（可调） | ✅ |
| **soft / NL**（差异化） | 中文一人称 + 关系词段落（"我家"/"我老板"/"昨天 Scott"…）出现在 `*.md` | `info` | ❌ | ✅ |
| **binaries** | > 50 KB 的 png/mp4/zip/pdf 出现在发布清单 | `warn` | ❌（提示确认） | ✅ |
| entropy 检测 | — | — | — | ❌ → v0.2 |
| verified-secret（真去验 API） | — | — | — | ❌ → 永不做 |

### 3.3 规则引擎

**最终决定**：vendor gitleaks `config/gitleaks.toml` 子集 ~30 条（MIT 兼容）+ 自研 identity/infra/business/NL 规则。零外部二进制依赖。

可选优化：`--use-gitleaks` 检测到本机有 gitleaks 时，secrets 类委托它跑，其它类仍走自研。

**为什么不自研全套 secrets 规则**：单人维护规则库必然落后于 gitleaks 社区。
**为什么不上 entropy**：在 prompt / 中文 / JSON mixed 文本上误报会爆炸，调参成本远大于价值。
**为什么不上 verified-secret**：会真往外打 API，引入新的隐私 / 网络 / 合规问题。

### 3.4 白名单 / 抑制机制

**唯一形态**：`.shipcheckignore`（gitignore 风格 glob，行尾可选 `# rule:<id>`）。

```
# 整行忽略：CHANGELOG 里允许出现旧路径
CHANGELOG.md

# 仅忽略某条规则：fixtures 目录里的假 token 不算
fixtures/**  # rule:secret.aws-access-key
```

**不做**：
- ❌ inline 注释（`// shipcheck: allow` 跨格式解析成本太高，v0.2 再说）
- ❌ baseline hash 文件（鼓励一次性签了就忘）

**交互式辅助**：CLI 报告时允许 `shipcheck --allow <finding-id>`，自动追加一行到 `.shipcheckignore` 并附 `# reason: <用户输入>`。

---

## 4. 用户交互

### 4.1 CLI 接口

```
shipcheck [path]                  # 扫描
shipcheck init                    # 写 prepublishOnly + .shipcheckignore 模板
shipcheck --allow <finding-id>    # 交互式加白名单
shipcheck --use-gitleaks          # 委托 gitleaks 跑 secrets
shipcheck --scan-mode=dir|npm     # 默认 npm，dir 适用于 skill/repo
shipcheck --format=stylish|json   # 默认 stylish
shipcheck --severity-threshold=high   # critical/high 阻塞，其他不阻塞
shipcheck --include-deps|--include-git
shipcheck --max-size=10MB
shipcheck --skip                  # 显式跳过（留痕）
```

### 4.2 输出格式

**Terminal (stylish, 默认)**：仿 eslint 彩色按文件聚合，每条 finding 给 3 个选项 hint：`(a) allow  (b) remove  (c) replace with placeholder`。

**JSON** (`--format=json`)：写入 `.shipcheck/last-report.json`，包含 tool version / git commit sha / 文件清单 / findings 数组（含 ruleId, severity, file, line, snippet, severityMasked）。

**SARIF**：v0.2。

### 4.3 退出码（eslint 风格）

| 退出码 | 含义 |
|---|---|
| `0` | 干净 |
| `1` | 至少一条达到 `--severity-threshold`（默认 `high`，即 critical/high 阻塞） |
| `2` | 工具自身错误（找不到 package.json、parse fail 等） |

### 4.4 集成点

- ✅ **`shipcheck init`** → 写 `package.json scripts.prepublishOnly`
- ✅ **手动 CLI**（每次发 clawhub skill / 推 repo 时人为跑）
- ❌ git pre-commit hook（v0.1，`--no-verify` 可绕过）
- ❌ clawhub publish 服务端 hook（v0.2，等 clawhub 服务端就绪）
- ❌ GH Action / VS Code 插件 / GUI（永不在 v1.x 范围内）

### 4.5 防 self-bypass

跑过 `--skip` 或环境变量 `SHIPCHECK_SKIP=1` 时：
1. 终端**红色显眼提示**「本次发布跳过了 shipcheck」
2. 追加一行到 `.shipcheck/skips.log`（含时间、git sha、tty 用户）
3. 不阻塞，但留痕给未来的 Scott 自己看

---

## 5. MVP 范围（v0.1，硬限 7 条）

1. ✅ npm 模式：静态解析 `package.json files + .npmignore + .gitignore` 得文件清单
2. ✅ 6 类检测器（secrets / identity / infra / business / soft NL / binaries）
3. ✅ 内置 30 条 vendor 自 gitleaks 的 toml secret 规则
4. ✅ `.shipcheckignore`（gitignore glob + `# rule:<id>` 限定）
5. ✅ stylish + json 输出，eslint 风格退出码
6. ✅ `shipcheck init` 子命令（一键 prepublishOnly + 模板文件）
7. ✅ 20 个 fixture + GH Actions CI（fixture 全过才能 release）

**砍掉、留给 v0.2+**：
- ❌ entropy 检测
- ❌ inline allow 注释
- ❌ baseline 文件
- ❌ SARIF 输出
- ❌ clawhub 服务端钩子
- ❌ git pre-commit hook
- ❌ `--auto-fix`（路径替换为 `$HOME`）

---

## 6. 后续路线

| 版本 | 加什么 | 触发条件 |
|---|---|---|
| **v0.2** | clawhub publish 服务端 hook、SARIF 输出、`--auto-fix`、inline allow 注释 | clawhub 服务端就绪 + Scott 自己 skip 率 > 30% |
| **v0.3** | entropy 检测（仅在 secret/identity context 内启用，避免全文扫）、verified-secret（可选、需 `--verify` 显式打开） | 真实仓库召回率 < 70% 时 |
| **v1.0** | 多语言文档支持（日 / 韩软泄漏规则）、官方 GH Action | 用户量 > 100 |

---

## 7. 风险 & 已知坑

| 风险 | 缓解 |
|---|---|
| **漏报**：内置规则覆盖不全 | (a) `--use-gitleaks` 委托 (b) 文案明确「best-effort」(c) `.shipcheck/skips.log` 让用户自己复盘 |
| **命名干扰**：npm 上有冷门 `shipcheck@0.2.0`（RN iOS App Store 检查工具） | 走 `@symbolstar/shipcheck` scope，README 第一行说清「pre-publish PII/secret check」；ClawHub slug 用 `shipcheck`（无人占用） |
| **误报**：中文 NL 软规则在技术文档里误中 | soft 类默认 `info`、不阻塞；首月不默认开 |
| **性能**：扫一个大 monorepo 太慢 | 默认排除 `node_modules`；10MB 文件不进内容扫；regex 用 `[u]` flag + 短路 |
| **跨平台**：Windows 路径分隔符、CRLF | v0.1 主测 macOS + Linux，Windows 走 best-effort（Scott 自己不用 Windows，先 ship） |
| **self-bypass**：Scott 自己嫌烦总 `--skip` | `.shipcheck/skips.log` 留痕 + 上线 2 周复盘 |
| **`npm pack` 视角准不准** | 必须先用 5-10 个真实包对照 `npm pack --dry-run`，差异 < 5% 才认；否则 fallback 到 dir 模式 |

---

## 8. 验收标准（v0.1 算 done）

1. ✅ 在 Scott 现有 5 个 OpenClaw skill / npm 包上跑通：抓出的 finding 数 > 0 且**人工复核误报率 < 30%**
2. ✅ Fixture（20 个微型包）：known-good 0 finding、known-bad 100% 抓到
3. ✅ 跑完一个真实包（含 README + src/）耗时 < 3 秒
4. ✅ `npm publish` + `prepublishOnly` 集成跑通：故意往 src 写一条 `/Users/symbolstar/...`，`npm publish` 被拦截、exit code 1
5. ✅ 自己 dogfood：shipcheck 自己的 npm 包通过自身扫描
6. ✅ README 第一段说清「best-effort、不替代人工 review」
7. ✅ `shipcheck-discussion.md`（这次圆桌产物）和本 PRD 都进 repo 作为决策溯源

---

## 9. 实施估时（7 天）

| Day | 任务 | 决断点 |
|---|---|---|
| **Day 1** (48h spike) | 仓库初始化 + 6 条 regex prototype + 扫 5 个真实 skill | **存废决断**：0 finding 或 > 50% 误报 → 停掉项目 |
| **Day 2** | 静态 `npm pack --dry-run` 实现 + 在 5-10 个真实 npm 包验证差异 < 5% | 否则 fallback 到 dir 模式 |
| **Day 3** | vendor gitleaks toml + 引擎核心 + 4 类规则（含 NL soft） | — |
| **Day 4** | `.shipcheckignore` 解析 + CLI UX + JSON report | — |
| **Day 5** | `init` 子命令 + 20 个 fixture + GH Actions CI | — |
| **Day 6** | Dogfood：扫自己 + 扫 5 个 OpenClaw 仓库 + 写 README | — |
| **Day 7** | 发 npm + clawhub skill + 写 blog 短文「我差点把家里 IP 发到 npm」 | blog 反馈定 v0.2 文案 |

---

## 10. 实施细节附录

### 10.1 仓库结构建议

```
shipcheck/
├─ package.json          # name: @symbolstar/shipcheck, bin: shipcheck
├─ src/
│  ├─ cli.ts             # commander/citty 入口
│  ├─ scanner.ts         # 主引擎
│  ├─ engines/
│  │  ├─ secrets.ts      # vendor gitleaks toml 跑 regex
│  │  ├─ identity.ts
│  │  ├─ infra.ts
│  │  ├─ business.ts
│  │  ├─ softNL.ts       # 中文一人称
│  │  └─ binaries.ts
│  ├─ manifest/
│  │  ├─ npmPack.ts      # 静态解析 files/.npmignore/.gitignore
│  │  └─ dirWalk.ts      # fallback
│  ├─ ignore.ts          # .shipcheckignore 解析
│  └─ report/
│     ├─ stylish.ts
│     └─ json.ts
├─ rules/
│  └─ gitleaks-subset.toml   # vendor 的 30 条
├─ fixtures/
│  ├─ good/{01..10}/
│  └─ bad/{01..10}/
├─ .shipcheckignore
└─ README.md             # 第一段必写「best-effort」
```

### 10.2 SKILL.md（OpenClaw 侧）frontmatter

```yaml
---
name: shipcheck
description: |
  Pre-ship safety net. Scan an npm package, OpenClaw skill, or git repo BEFORE publishing to
  catch personal info leaks (absolute home paths, emails, internal IPs/Tailscale, private project
  codenames, AWS/GitHub/OpenAI tokens, soft Chinese NL leaks). Best-effort PII checkup, NOT a
  secret-scanner replacement. Use when user is about to npm publish / clawhub publish / push
  public GitHub repo, or asks "is it safe to share this?", "check leaks", "扫一下个人信息",
  "发布前体检", "shipcheck".
---
```

### 10.3 package.json 关键字段

```json
{
  "name": "@symbolstar/shipcheck",
  "version": "0.1.0",
  "bin": { "shipcheck": "./dist/cli.js" },
  "files": ["dist", "rules", "README.md"],
  "scripts": {
    "prepublishOnly": "shipcheck && npm run build && npm test"
  }
}
```

### 10.4 Tagline 候选

- *"shipcheck — your pre-ship safety net."*
- *"Don't ship what you'll regret."*
- *"PII/secret 体检，发布前一键过。"*

---

_决策溯源：`shipcheck-discussion.md` · OpenProse run `20260513-152603-894b01`_
_PRD 作者：main agent，基于 5-agent 圆桌结论收口_
