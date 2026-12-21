---
name: Test Knowledge Archive
description: 在测试验证完成后归档知识：收集 API / E2E / 手工验证的真实运行证据，生成按需求与日期命名的验证归档记录，并回写 tests/<需求标题>/README、tests/README、测试点/用例文档、知识库 API/E2E 手册、ADR、复盘与导航索引，同时校验链接、占位符与结论一致性。当用户说“测试验证完成了，归档知识 / 知识归档 / 沉淀测试结果 / 更新测试知识库 / 把这次验证记录到知识库 / 归档回归结论”时使用。
---

# 测试验证知识归档（Test Knowledge Archive）

在**测试验证完成之后**，把一次需求 / 迭代的验证事实、覆盖结论、缺陷修复、操作命令、决策与经验沉淀进项目知识库。本 Skill 只负责**归档与回写**，不编写新测试代码；如验证尚未完成，先运行测试或向用户获取真实结果，再归档。

## 核心规则（必须遵守）

1. **先有证据，后有归档**：归档中的命令、通过/失败数、耗时、环境、日期必须来自真实运行结果或用户提供的日志；禁止编造、推测数字，禁止把失败写成通过。没有证据的内容标为「未执行 / 待补充」。
2. **事实源优先**：`tests/`、`cases.json`、测试代码、`playwright.config.*`、`package.json`、`server/` 是当前行为的事实源。文档与代码冲突时，先标明冲突并修正文档（或记录为缺口），不要照抄过时描述。
3. **固定归档位置与命名**：
   ```text
   docs/knowledge-base/06-archive/
   ├── README.md                                  # 验证归档索引（按需求维护）
   └── <需求标题>/
       └── YYYY-MM-DD-test-verification.md       # 一次验证一份记录
   ```
   - `<需求标题>` 必须与 `tests/<需求标题>/` 目录名完全一致，不重命名、不新建近似目录。
   - 同一天同一需求复测：在已有记录中追加「复测记录」小节并更新结论，不另起同名文件；不同日期新建文件并链接上一份记录。
4. **最小充分、链接优先**：归档记录写「结论、证据、差异、缺口、落点」，不复制整份用例/测试代码；细节链接到 `tests/<需求标题>/`、`test-points/`、`test-cases/` 和知识库文章。
5. **按类型精准回写**：只更新与本次验证相关的文档，沿用原结构、编号与锚点；不整篇重写、不删除历史记录、不制造多个互相矛盾的权威源。
6. **区分已自动化与已覆盖**：一个 test 可能覆盖多条 case（如 9 个 API test 覆盖 37 条 API case），必须写清「测试数 vs 用例数 vs 测试点数」，不能把 test 数当成用例数。
7. **缺口显式化**：未自动化、未执行、环境阻塞、需求待确认、已知风险必须写入「未覆盖 / 阻塞 / 风险」，不能因测试全绿而省略。
8. **敏感信息脱敏**：不写入账号密码、Token、Cookie、私钥、真实用户数据或生产数据；命令优先使用环境变量、占位符或项目相对路径。
9. **新增导航必须可达**：新增归档记录后更新 `06-archive/README.md`；新增知识库文章时同步更新 `docs/knowledge-base/README.md` 的导航与结构树。
10. **交付前自检**：运行 `scripts/check_archive.py`，确保占位符已替换、必需章节齐全、相对链接有效、需求 README 已回链归档记录。

## 触发时机与范围

适用：

- API / E2E / 手工验证全部或部分完成，用户要求归档；
- 需求交付、迭代收尾、回归验证完成后的知识沉淀；
- 修复缺陷并补充回归用例后，需要更新知识库 / 复盘 / 命令手册。

不适用：

- 还没有验证结果 → 先使用 `test-code-generator` 的校验与运行流程完成验证，或向用户索取运行输出；
- 只写测试代码 / 测试点 / Xmind → 分别使用 `test-code-generator`、`test-case-xmind`；
- 只需要临时记录个人笔记 → 不污染知识库。

上游衔接：

- `tests/<需求标题>/`（meta、cases.json、测试代码、README）通常来自 `test-code-generator`；
- `test-points/<需求标题>/` 来自测试点设计 / 审查；
- `test-cases/<需求标题>/` 来自 `test-case-xmind`；
- 页面扫描结果可来自 `page-scanner`（`page-scans/`），作为覆盖证据链接即可，不复制整份报告。

## 工作流程

### 第 0 步：确认归档对象与验证证据

1. 从用户输入或 `tests/<需求标题>/meta.json` 的 `requirementTitle` / `docTitle` 确定需求标题与需求目录。
2. 检查必需产物是否存在：
   - `tests/<需求标题>/{meta.json,README.md,api/,e2e/}`；
   - `test-points/<需求标题>/`、`test-cases/<需求标题>/`（若项目有）。
3. 收集本次验证证据：运行命令、通过/失败/跳过数、耗时、环境（如端口 / 数据库）、失败与修复过程、复测结果。若用户只给出部分结果，先补齐或明确标记「未执行」；不要凭印象补数字。
4. 记录归档日期（本地日期 `YYYY-MM-DD`）与 Owner（默认沿用 `meta.json` 作者 / 项目组）。

### 第 1 步：读取产物，抽取知识

依次读取并核对：

- `tests/<需求标题>/meta.json`：范围、假设、优先级口径、模块；
- `tests/<需求标题>/api/cases.json`、`e2e/cases.json`：用例总数、类型、优先级、场景分布；
- `tests/<需求标题>/api/*.test.js`、`e2e/*.spec.js`：实际 test 数量与测试名，建立 test → case（或模块）映射；
- `tests/<需求标题>/README.md`、`tests/README.md`、根 `README.md`：当前记录的命令、数量、结果是否过时；
- `test-points/<需求标题>/`、`test-cases/<需求标题>/README.md`：测试点、Xmind 产物与假设；
- `docs/knowledge-base/` 相关文档：`README.md`、`01-system/`、`02-testing/`、`03-decisions/`、`05-retro/`，判断是否需要更新；
- 本次验证中出现的失败、根因、修复文件、新增/调整的命令或脚本。

按类型抽取：

| 知识类型 | 抽取内容 | 典型落点 |
| --- | --- | --- |
| 验证事实 | 命令、结果（passed/failed/skipped）、耗时、环境、日期 | `06-archive/<需求>/<日期>-test-verification.md`、`tests/<需求>/README.md` |
| 覆盖映射 | test ↔ case / 模块映射、自动化与手工边界 | 归档记录、需求 README、`test-case-catalog.md` |
| 缺陷与修复 | 现象、根因、归类（产品/测试/环境/需求）、修复、防复发 | 归档记录、`lessons-learned.md`（有复用价值时） |
| 操作与排障 | 新命令、脚本、参数、端口/环境注意点 | `e2e-playbook.md`、根 README、`tests/README.md` |
| 接口与领域规则 | 新增/变更接口、字段、校验、统计/排序口径 | `01-system/api-and-domain.md`（及 `architecture.md`） |
| 决策与取舍 | 背景、备选方案、结论、复审条件 | 新增/更新 ADR（`03-decisions/ADR-NNN-*.md`） |
| 假设与缺口 | 待确认问题、未自动化项、风险 | 归档记录「未覆盖/风险」、需求 README、`meta.json`（仅在假设本身变化时） |
| 索引与导航 | 新文章/新归档入口 | `docs/knowledge-base/README.md`、`06-archive/README.md` |

自动统计建议（真实读取文件后计算）：

```bash
# 用例数（JSON）
python3 - <<'PY'
import json, pathlib
root = pathlib.Path("tests/<需求标题>")
for kind in ("api", "e2e"):
    p = root / kind / "cases.json"
    if p.exists():
        d = json.loads(p.read_text(encoding="utf-8"))
        print(kind, len(d.get("cases", [])))
PY
```

测试数量以实际运行输出（如 `12 passed`、`tests 9`）和测试源码中的 `test(` 数量为准，并与用例数分开记录。

### 第 2 步：制定归档计划（先映射，后写入）

按 `references/archive-mapping.md` 的决策表选择本次需要新增/更新的文件，形成简短计划：

| 知识 | 目标文件 | 动作（新增/更新/不改） | 理由 |
| --- | --- | --- | --- |

- 默认直接执行；**涉及新增 ADR、推翻既有决策、修改需求范围/优先级口径**时，先向用户展示建议并等待确认。
- 已有文档只做定点修改（补一节 / 更新表格一行 / 刷新结果块），保留原有结构与历史记录。
- 发现文档与事实源冲突（过时路径、数量、命令）时，要么顺手修正，要么写入归档记录「待办」，不能无视。

### 第 3 步：生成验证归档记录

从 `templates/verification-record.template.md` 复制到：

```text
docs/knowledge-base/06-archive/<需求标题>/YYYY-MM-DD-test-verification.md
```

必填内容：

1. **元信息**：需求标题、验证日期、归档日期、执行人 / Owner、环境（Node / 浏览器 / 数据库 / 端口）、需求来源链接；
2. **一句话结论**：通过 / 部分通过 / 未通过，以及关键数字；
3. **验证命令与实际结果**：逐条列出命令、结果、耗时与备注；区分「本次实跑」「引用历史记录」「未执行」；
4. **覆盖与映射**：API / E2E 测试数、覆盖 case 数、测试点数、模块覆盖摘要、test → case 映射链接；
5. **验证中发现并修复的问题**：现象、根因、归类、修复、回归验证；
6. **未覆盖、阻塞与风险**：未自动化、未执行、环境问题、已知缺口；
7. **假设与待确认**；
8. **知识落点**：本次新增/更新的每个文件与摘要；
9. **复现与排障要点**：关键命令、端口占用处理、数据隔离、常见坑；
10. **关联链接**：需求目录、用例 JSON、测试点、Xmind、相关 ADR / 文档。

同一天复测时在文件末尾追加：

```markdown
## 复测记录

### YYYY-MM-DD HH:mm（第 N 次复测）

- **命令**：……
- **结果**：……（与上次差异）
- **结论更新**：……
```

并同步更新顶部元信息 / 结论（保留历史复测记录）。

### 第 4 步：回写现有文档

按第 2 步计划执行，至少检查以下回写项（按实际情况选择）：

- `tests/<需求标题>/README.md`：更新「运行与校验」的真实命令与最近结果（含日期），加入归档记录链接；同步映射、假设、缺口。
- `tests/README.md`：更新「当前需求」表格中的测试数量与结果说明；运行方式/脚本变化时更新 Runner 配置与命令示例。
- 根 `README.md`：测试章节的数量、命令、最近结果变化时同步更新。
- `test-points/<需求标题>/test-points.md`：如补充了自动化覆盖说明或测试点状态，写清「已验证 / 未自动化 / 缺口」并回链归档记录；**不要擅自给 JSON 增加未约定的字段**。
- `test-cases/<需求标题>/README.md`：用例统计、运行命令或验证结果变化时同步刷新。
- `docs/knowledge-base/01-system/api-and-domain.md` / `architecture.md`：接口、字段、领域规则、模块职责变化时更新。
- `docs/knowledge-base/02-testing/e2e-playbook.md`：命令、脚本、调试方式、排障经验变化时更新。
- `docs/knowledge-base/02-testing/test-case-catalog.md`：基线 / 用例目录、追踪矩阵、覆盖缺口变化时更新（新需求测试同时回链 `tests/README.md`）。
- `docs/knowledge-base/03-decisions/`：出现新的技术/流程取舍时，按 `04-templates/adr-template.md` 新增 ADR（先确认）。
- `docs/knowledge-base/05-retro/lessons-learned.md`：踩到可复用新坑时，按文中「新增条目模板」追加条目（现象 → 根因 → 处理 → 可复用结论 → 关联），并更新自动化结果记录。
- `docs/knowledge-base/README.md`：新增归档目录/文章时更新快速导航与结构树。
- `docs/knowledge-base/06-archive/README.md`：维护需求索引（需求标题、验证日期、结论、record 链接、最近更新）。

写作要求：

- 结论前置，数字可核对；每条更新附日期与来源（命令 / 日志 / 归档记录）。
- 文档内命令可直接复制执行；优先写 npm scripts / 相对路径，避免写死个人绝对路径。
- 每条有复用价值的经验必须含「边界 / 何时不适用」。
- 不把泄密内容写进归档，不复制大段日志；只保留关键输出与复现命令。

### 第 5 步：校验与交付

运行校验脚本：

```bash
python3 <skill_dir>/scripts/check_archive.py \
  --root <项目根目录> \
  --title "<需求标题>" \
  --date YYYY-MM-DD
```

脚本会检查：归档记录存在且必需章节齐全、无模板占位符、归档记录和需求 README 的相对链接可达、需求 README 已回链归档记录、归档索引 / 知识库导航提示；有 `ERROR` 时修复后重跑。

人工一致性检查：

- [ ] 归档记录、需求 README、`tests/README.md`、根 `README.md`、`test-cases/README.md` 中的测试数量 / 结果 / 日期一致；
- [ ] 「测试数」「case 数」「测试点数」三者区分清楚；
- [ ] 失败、跳过、未执行项都有如实记录与原因；
- [ ] 新增/修改的知识库文章已加入导航，旧路径/旧命令已同步修正；
- [ ] 敏感信息已脱敏，无个人凭据或真实用户数据。

最终回复包含：

- 归档记录路径与一句话结论；
- 验证结果摘要（API / E2E / 手工，含耗时与日期）；
- 本次新增 / 更新的文档清单（按知识类型）；
- 未覆盖、阻塞与待确认项；
- 校验脚本结果。

## 常见坑与处理

- **没有跑测试就归档**：禁止编造通过数；先运行或让用户提供日志，无法获取就写「未执行」。
- **把 test 数当用例数**：9 个 API test 可能覆盖 37 条 API case；分别统计并注明映射关系。
- **历史记录被覆盖**：更新需求 README 的结果块时保留历史版本/复测记录，新日期另建归档文件或追加复测小节。
- **文档各说各话**：归档后至少统一归档记录、需求 README、`tests/README.md`、根 README 的数量与日期；以事实源为准。
- **环境问题污染结论**：端口占用（如 4173 被占用）可换 `E2E_PORT` 重跑并记录原因与最终结果，不要把环境失败写成产品失败或隐瞒不写。
- **需求目录名不一致**：归档目录名必须与 `tests/` 下需求目录一致；不要用简称或改写标题。
- **知识重复**：同一结论只保留一个权威位置，其他文档链接过去；更新已有文章而不是另开一篇。
- **过期文档不处理**：发现旧命令/旧路径（如 `tests/e2e/...`）与现状不符时，至少修正或登记为归档待办。
- **无边界经验**：复盘条目只写「注意 X」不合格，必须写清现象、根因、处理、复用结论与边界。

## 参考、模板与脚本（相对本目录）

- `references/archive-mapping.md`：知识类型 → 文件落点映射、更新决策表、证据口径与示例（含 TaskFlow）
- `templates/verification-record.template.md`：验证归档记录模板（必填章节）
- `templates/archive-plan.template.md`：归档计划表模板
- `scripts/check_archive.py`：归档完整性校验（章节、占位符、链接、回链）

> 配套 Skill：`test-code-generator`（生成并运行 tests 内容）→ `test-case-xmind`（生成 Xmind/测试点文档）→ 本 Skill（验证完成后归档与回写知识库）。验证结果需先由 `test-code-generator` 流程或用户确认。
