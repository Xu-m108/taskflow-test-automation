# 知识归档映射与证据口径

本文件补充 `SKILL.md`：说明验证完成后每类知识应该落到哪里、何时只链接不复写，以及证据如何记录。

## 1. 落点决策表

| 编号 | 触发条件 | 必须更新 / 新增 | 可选更新 | 不要做 |
| --- | --- | --- | --- | --- |
| K1 | 任何一次测试验证完成 | `docs/knowledge-base/06-archive/<需求>/<日期>-test-verification.md`；`06-archive/README.md` 索引；`tests/<需求>/README.md` | — | 不凭记忆写结果；不把归档记录放进 `tests/` 冒充测试文件 |
| K2 | 测试数量 / 脚本 / 运行方式变化 | `tests/README.md` | 根 `README.md` 测试章节 | 不在多处各写一套互相矛盾的命令 |
| K3 | 发现并修复缺陷（产品 / 测试 / 环境 / 需求） | 归档记录「问题与修复」 | 可复用教训写 `05-retro/lessons-learned.md`；产品规则写 `01-system/api-and-domain.md` | 不只写“已修复”，不写根因 |
| K4 | 接口 / 字段 / 校验 / 排序统计口径变化 | `01-system/api-and-domain.md` | `01-system/architecture.md`；相关用例 JSON | 不把接口细节复制进归档记录正文，链接即可 |
| K5 | 测试框架 / 命令 / 调试 / 排障变化 | `02-testing/e2e-playbook.md` | 根 `README.md`；`tests/README.md` | 不记录未实际执行过的命令 |
| K6 | 定位策略 / 元素契约变化 | `02-testing/locator-strategy.md` | 新增或修订 ADR | 不把临时 CSS/XPath 当长期契约写进规范 |
| K7 | 新的技术 / 流程取舍（为什么选 A 不选 B） | 新增 ADR：`03-decisions/ADR-NNN-<slug>.md`（先确认） | `docs/knowledge-base/README.md` 导航 | 不把决策藏在需求 README 里不留 ADR |
| K8 | 踩到可复用新坑 | `05-retro/lessons-learned.md` 追加编号条目 | 归档记录「复现与排障」链接过去 | 不写只有现象没有根因/预防的条目 |
| K9 | 用例目录 / 追踪矩阵 / 覆盖缺口变化 | `02-testing/test-case-catalog.md`（基线目录） | `tests/README.md`、需求 README | 不复制完整 cases.json 内容 |
| K10 | 测试点覆盖状态 / 缺口说明 | `test-points/<需求>/test-points.md`；归档记录 | 需求 README | 不给 `test-points.json` 擅自加未约定字段导致校验失败 |
| K11 | 新增知识库文章 / 归档目录 / 导航入口 | `docs/knowledge-base/README.md` 导航与结构树 | `06-archive/README.md` | 不新增无人引用的孤立文档 |
| K12 | 需求范围 / 优先级口径 / 假设变化 | `tests/<需求>/meta.json`（确认后）；需求 README；归档记录「假设与待确认」 | 测试点 / 用例 JSON 同步 | 不静默修改假设使测试“看起来通过” |

## 2. 更新顺序（避免循环依赖）

1. **事实核对**：读取测试代码、cases JSON、实际运行输出，列出真实数字与命令；
2. **先写归档记录**：固定结论与证据；
3. **回写源文档**：需求 README、tests README、测试点/用例文档、知识库各文章；
4. **更新索引与导航**：`06-archive/README.md`、`docs/knowledge-base/README.md`（如有新增）；
5. **最后校验**：`check_archive.py` + 人工一致性检查。

## 3. 证据口径

### 3.1 必须记录的证据字段

| 字段 | 示例 | 说明 |
| --- | --- | --- |
| 验证日期 | `2026-12-18` | 实际执行日期，不是文档创建日期 |
| 命令 | `E2E_PORT=4180 npm run test:e2e:req -- "新功能"` | 可直接复制；环境变量与参数完整 |
| 结果 | `12 passed (22.9s)` | 同时记录通过 / 失败 / 跳过 / 耗时 |
| 环境 | `Node v22.x / Chrome / SQLite :memory: / port 4180` | 端口、数据库、浏览器等影响复现的变量 |
| 来源 | `本次实跑` / `用户提供日志` / `历史记录引用` | 防止把旧结果当成新验证 |
| 结论 | `通过` / `部分通过` / `未通过` | 有失败或未执行时不能只写“通过” |

### 3.2 三种数量分开写

```markdown
- API：9 个 test（覆盖 37 条 API case）
- E2E：12 个 test（覆盖 53 条 E2E case）
- 测试点：67 个（全部被 case 回链）
```

- **test 数**：可执行测试函数数量（如 node:test 的 `test(...)`、Playwright 的 `test(...)`）。
- **case 数**：`cases.json` 中 `cases` 条数，是测试设计用例，不是一 test 一 case。
- **测试点数**：`test-points.json` 中 `testPoints` 条数。

### 3.3 失败与阻塞的归类

| 归类 | 含义 | 归档动作 |
| --- | --- | --- |
| 产品缺陷 | 实现违反需求 / 契约 | 记录现象、修复提交、回归用例；更新领域文档（如规则不清） |
| 测试缺陷 | 断言 / 定位 / 造数错误 | 记录根因与修正方式；可复用则写复盘 |
| 环境问题 | 端口占用、浏览器缺失、依赖未装 | 记录处理命令与最终结果，不写成产品失败 |
| 需求歧义 | 文档未定 / 待确认 | 记录暂用假设与确认人，更新 `meta.assumptions` |
| 未执行 | 缺环境 / 缺数据 / 超范围 | 写入未覆盖与风险，不标记为通过 |

## 4. 写作风格

- 标题用「结论 / 问题」式表达，避免「关于……的说明」。
- 先结论后依据；数字与链接可核对。
- 每条复盘 / 经验包含：现象 → 根因 → 处理 → 可复用结论 → 边界 / 不适用场景 → 关联。
- 命令优先使用项目脚本（`npm run test:e2e:req -- "新功能"`）或相对路径。
- 不在文档中堆砌完整日志、整份 JSON 或大段源码；保留关键输出与链接。

## 5. TaskFlow 项目示例

| 需归档的内容 | 落点 |
| --- | --- |
| 新需求验证结果（新功能需求文档：API 9 passed、E2E 12 passed） | `docs/knowledge-base/06-archive/TaskFlow 新功能需求文档/2026-12-18-test-verification.md` |
| 需求内自动化映射与假设 | `tests/TaskFlow 新功能需求文档/README.md` |
| 全量需求表与测试数量 | `tests/README.md`、根 `README.md` |
| 运行命令（按需求 / 单条 / 端口占用） | `docs/knowledge-base/02-testing/e2e-playbook.md` |
| 接口 / 领域规则变化 | `docs/knowledge-base/01-system/api-and-domain.md` |
| 新增坑与经验 | `docs/knowledge-base/05-retro/lessons-learned.md` |
| 新决策 | `docs/knowledge-base/03-decisions/ADR-NNN-*.md` |
| 归档索引 | `docs/knowledge-base/06-archive/README.md` |
