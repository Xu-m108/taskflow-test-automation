# TaskFlow 新功能需求文档 — 测试验证归档（2026-12-21）

## 0. 元信息

| 项目 | 内容 |
| --- | --- |
| 需求标题 | TaskFlow 新功能需求文档 |
| 验证日期 | 2026-12-21 |
| 归档日期 | 2026-12-21 |
| 执行人 / Owner | TaskFlow 项目组 |
| 结论 | 通过 |
| 需求来源 | [需求摘要](../../../requirements/taskflow-v2.md)（V1.0，2026-12-18，待评审） |
| 需求目录 | [tests/TaskFlow 新功能需求文档/](../../../../tests/TaskFlow%20新功能需求文档/README.md) |
| 测试点 | [test-points/TaskFlow 新功能需求文档/](../../../../test-points/TaskFlow%20新功能需求文档/test-points.md)（67 个） |
| 用例交付 | [test-cases/TaskFlow 新功能需求文档/](../../../../test-cases/TaskFlow%20新功能需求文档/README.md) |
| 环境 | Node v22.22.1 / Google Chrome / SQLite `:memory:` / E2E 端口 4173 |
| 归档记录 | 本文件 |

## 1. 一句话结论

v2 新功能测试 **API 9 passed、E2E 12 passed（28.9s）**；全量回归 **API 18 passed、E2E 30 passed（46.9s）**，GitHub Actions 通过，无阻塞项。

## 2. 验证命令与实际结果

| 类型 | 命令 | 结果 | 耗时 | 来源 | 备注 |
| --- | --- | --- | --- | --- | --- |
| API（本需求） | `node --disable-warning=ExperimentalWarning --test "tests/TaskFlow 新功能需求文档/api/features.test.js"` | **9 passed** | 305ms | 本次实跑 | 覆盖 37 条 API case |
| E2E（本需求） | `npm run test:e2e:req -- "新功能"` | **12 passed** | 28.9s | 本次实跑 | 覆盖 53 条 E2E case |
| API（全量） | `npm run test:api` | **18 passed** | 242ms | 本次实跑 | v1 9 + v2 9 |
| E2E（全量） | `npm run test:e2e` | **30 passed** | 46.9s | 本次实跑 | v1 18 + v2 12，1 worker |
| 结构校验 | `python3 skills/test-code-generator/scripts/check_tests_layout.py --root .` | **OK** | — | 本次实跑 | 2 个需求目录；37 API + 53 E2E case；67 测试点 |
| CI | GitHub Actions `tests` | **success** | — | [run 50750232779](https://github.com/Xu-m108/taskflow-test-automation/actions/runs/50750232779) | API + E2E |
| 稳定性复测 | `npx playwright test ... --repeat-each=2` | 未执行 | — | — | v2 未做同等复测，已列入后续项 |

## 3. 覆盖与映射

### 3.1 数量摘要

| 维度 | 数量 | 说明 |
| --- | ---: | --- |
| API test | 9 | `tests/TaskFlow 新功能需求文档/api/features.test.js` |
| API case | 37 | `tests/TaskFlow 新功能需求文档/api/cases.json` |
| E2E test | 12 | `tests/TaskFlow 新功能需求文档/e2e/{planning,efficiency,advanced}.spec.js` |
| E2E case | 53 | `tests/TaskFlow 新功能需求文档/e2e/cases.json` |
| 测试点 | 67 | `test-points/TaskFlow 新功能需求文档/test-points.json` |
| 全量自动化 | 48 | 30 E2E + 18 API（含 v1 基线） |

### 3.2 模块 / 用例映射

| 模块 | API test | E2E test | 结果 |
| --- | --- | --- | --- |
| R1 智能日期视图 | 智能日期范围、逾期时间口径、子任务搜索与导航计数 | E2E-19 智能日期视图 | 通过 |
| R2 重复任务 | 重复任务：每日、多选星期、月末锚点、结束日期、跳过与取消完成回滚 | E2E-21 重复任务 | 通过 |
| R3 子任务 | 子任务：校验、完成联动、取消完成与搜索 | E2E-20 子任务 | 通过 |
| R4 截止时间与提醒 | 提醒：排期、到点触发、去重、稍后提醒、取消与错过补发 | E2E-26 提醒中心 | 通过 |
| R5 快速录入 | —（由 E2E 覆盖） | E2E-22 快速添加 | 通过 |
| R6 自定义视图 | 自定义筛选视图：CRUD、计数、校验与上限 | E2E-23 / E2E-24 视图与空状态 | 通过 |
| R7 批量与撤销 | 批量操作与撤销：移动、优先级、日期、完成生成下一期、取消完成回滚与删除 | E2E-25 批量操作与撤销 | 通过 |
| R8 日历视图 | —（由 E2E 覆盖） | E2E-27 日历 / E2E-30 移动端日历 | 通过 |
| R9 任务模板 | 任务模板：CRUD、复用排序、校验与项目删除后的自动改挂 | E2E-28 任务模板 | 通过 |
| R10 导出导入备份 | 导出、CSV、覆盖恢复、校验失败不改数据与旧版本备份迁移 | E2E-29 数据与备份 | 通过 |
| 迁移 / 兼容 | 旧数据库文件可自动迁移新增列 | — | 通过 |

完整映射见 [需求 README](../../../../tests/TaskFlow%20新功能需求文档/README.md) 与 [用例目录](../../02-testing/test-case-catalog.md)。

## 4. 验证中发现并修复的问题

| 编号 | 现象 | 根因 | 归类 | 修复 / 处理 | 回归验证 |
| --- | --- | --- | --- | --- | --- |
| 1 | v1 删除用例仍按「取消 → 确认」编写，v2 实际为直接删除 + 5 秒撤销 | 交互契约变更，测试与测试点未同步 | 测试 / 需求 | 更新 `tests/TaskFlow 基础功能/e2e/tasks.spec.js` 的删除用例与相关测试点；撤销与令牌过期由 v2 批量 / 撤销用例覆盖 | 全量 E2E 30 passed |
| 2 | 测试目录需要从 `tests/api`、`tests/e2e` 迁移到按需求分目录 | v2 引入需求级测试资产，旧结构无法隔离基线与新需求 | 工程 / 规范 | 新结构 `tests/需求目录名/{api,e2e}`；共享 helpers 移至 `tests/support/`；结构校验通过 | 2 个需求目录校验 OK |

## 5. 未覆盖、阻塞与风险

- **未自动化 / 未覆盖**：
  - 1000 条任务下的列表 / 搜索性能基线；
  - 多浏览器矩阵（Safari / Firefox）；
  - axe-core 可访问性自动扫描；
  - 跨时区（浏览器与服务器日期不同）的端到端场景；
  - 真实文件数据库的崩溃 / 重启恢复目前仅手工验证。
- **阻塞 / 未执行**：无；v2 的 `--repeat-each=2` 稳定性复测未执行，已列为后续项。
- **已知风险**：提醒依赖 TaskFlow 页面打开（产品边界）；v2 需求文档仍为「待评审」，Q1–Q6 按建议方案作为预期基线。

## 6. 假设与待确认

| 编号 | 假设 / 待确认项 | 当前处理 | 后续动作 |
| --- | --- | --- | --- |
| Q1 | 重复任务基准日 = `max(原截止日, 完成日)`，不补生成遗漏期次 | 按当前实现验证 | 产品 / 研发确认 |
| Q2 | 提醒依赖页面打开，不做系统级推送 | 作为 V1 边界 | 后续 PWA / 服务端通道另行立项 |
| Q3 | 完成父任务先确认，再联动完成子任务 | 按当前实现验证 | 产品确认 |
| Q4 | V1 仅支持覆盖恢复，不支持合并导入 | 按当前实现验证 | 后续评估 |
| Q5 | 快速添加不解析重复规则 | 按当前实现验证 | 产品确认 |
| Q6 | 保存视图仅本地个人视图，无共享 | 按当前实现验证 | 产品确认 |

## 7. 知识落点（本次更新）

| 知识类型 | 文件 | 更新摘要 |
| --- | --- | --- |
| 验证归档 | 本文件 | 新增 v2 全量验证记录 |
| 系统事实 | [`01-system/api-and-domain.md`](../../01-system/api-and-domain.md) | 补 v2 接口、查询参数、字段规则、错误码、数据模型 |
| 系统事实 | [`01-system/architecture.md`](../../01-system/architecture.md) | 补 `server/domain.js`、v2 数据表与增量数据流 |
| 测试资产 | [`02-testing/test-case-catalog.md`](../../02-testing/test-case-catalog.md) | 补 v2 12 E2E + 9 API 目录与追踪矩阵 |
| 复盘 | [`05-retro/lessons-learned.md`](../../05-retro/lessons-learned.md) | 新增「删除从确认改为撤销」经验；更新自动化结果 |
| 归档索引 | [`06-archive/README.md`](../README.md) | 新增本记录索引 |
| 需求 README | [`tests/TaskFlow 新功能需求文档/README.md`](../../../../tests/TaskFlow%20新功能需求文档/README.md) | 补验证日期与归档回链 |

## 8. 复现与排障要点

- 数据隔离：E2E 使用 `:memory:` SQLite，`webServer` 自动启动真实服务；每个用例前通过 `resetData()` 重置任务、视图、模板与自定义项目。
- 端口：E2E 默认 `4173`；被占用时用 `E2E_PORT=4180 npm run test:e2e:req -- "新功能"`。
- 浏览器：本地默认 Chrome；CI 使用 Playwright 自带 Chromium（`CI=1`）。
- 失败排查：`test-results/`、`playwright-report/`、trace 与失败截图。

```bash
npm run test:api
npm run test:e2e
npm run test:e2e:req -- "新功能"
npm run test:e2e:case -- "提醒中心"
npm run test:e2e:report
```

## 9. 关联链接

- 需求摘要：[`docs/requirements/taskflow-v2.md`](../../../requirements/taskflow-v2.md)
- 需求 README：[`tests/TaskFlow 新功能需求文档/README.md`](../../../../tests/TaskFlow%20新功能需求文档/README.md)
- API case：[`api/cases.json`](../../../../tests/TaskFlow%20新功能需求文档/api/cases.json)
- E2E case：[`e2e/cases.json`](../../../../tests/TaskFlow%20新功能需求文档/e2e/cases.json)
- 测试点：[`test-points.md`](../../../../test-points/TaskFlow%20新功能需求文档/test-points.md)
- Xmind 说明：[`test-cases/README.md`](../../../../test-cases/TaskFlow%20新功能需求文档/README.md)
- 相关 ADR：[ADR-001](../../03-decisions/ADR-001-locator-strategy.md)、[ADR-002](../../03-decisions/ADR-002-e2e-test-architecture.md)

---

### 复测记录（可选）

#### 2026-12-21 冒烟 / 回归标签落地后复测

- **命令**：`npm run test:smoke`、`npm run test:regression`
- **结果**：冒烟 **13 passed**（5 API + 8 E2E，约 10.7s）；全量回归 **API 18 + E2E 30 passed**（E2E 约 44.2s）。
- **结论更新**：标签只影响筛选，不改变测试行为；全量结果与首次验证一致，未发现新增失败。
- **后续**：新增用例按 `@smoke` / `@regression`（API 为 `[smoke][regression]` / `[regression]` 前缀）规范执行；结构校验会提示缺失标签。
