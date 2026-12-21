# TaskFlow 新功能需求文档 — tests 目录

- 需求来源：[TaskFlow 新功能需求文档 V1.0](../../docs/requirements/taskflow-v2.md)（2026-12-18，状态：待评审）
- 最近验证：2026-12-21，API 9 passed、E2E 12 passed（全量 18 + 30）；见 [验证归档](../../docs/knowledge-base/06-archive/TaskFlow%20新功能需求文档/2026-12-21-test-verification.md)
- 元信息：`meta.json`
- 测试点：`../../test-points/TaskFlow 新功能需求文档/test-points.json`、`test-points.md`（67 个）
- Xmind 测试用例（可选）：`../../test-cases/TaskFlow 新功能需求文档/exports/TaskFlow 新功能需求文档-测试用例.xmind`

## 目录

```text
tests/TaskFlow 新功能需求文档/
├── meta.json              # 需求元信息、模块顺序、范围/假设、优先级口径
├── api/
│   ├── cases.json         # 仅 API 用例：37 条（TC-API-001 ~ TC-API-037）
│   └── features.test.js   # API 可执行测试：9 个 test（node:test + 内存 SQLite + 随机端口）
├── e2e/
│   ├── cases.json         # 仅 E2E 用例：53 条（TC-E2E-001 ~ TC-E2E-053）
│   ├── planning.spec.js   # 日期视图、子任务、重复任务（3 个 test）
│   ├── efficiency.spec.js # 快速添加、自定义视图、批量操作与撤销（4 个 test）
│   └── advanced.spec.js   # 提醒、日历（桌面+移动端）、模板、数据备份（5 个 test）
└── README.md
```

> API 与 E2E 严格分目录、分 case JSON、分测试文件；共享 helpers 位于 `tests/support/helpers.js`，spec 通过 `../../support/helpers.js` 引入。测试名沿用既有命名（未强制 `[TC-xxx]` 前缀），后续新增测试建议带 `[TC-API-xxx]` / `[TC-E2E-xxx]` 前缀。

## 用例 → 自动化映射（模块级）

### API：`api/cases.json`（37 条） → `api/features.test.js`（9 个 test）

| 测试名（`features.test.js`） | 主要覆盖用例（`api/cases.json`） |
| --- | --- |
| 智能日期范围、逾期时间口径、子任务搜索与导航计数 | 全局逾期/统计口径与 R1 日期视图范围（`TC-API-001`、`TC-API-002`、`TC-API-004` 等） |
| 子任务：校验、完成联动、取消完成与搜索 | R3 子任务校验、父子联动、统计/搜索（`TC-API-010` ~ `TC-API-013`） |
| 重复任务：每日、多选星期、月末锚点、结束日期、跳过与取消完成回滚 | R2 重复规则、生成、月末、结束/跳过、回滚（`TC-API-005` ~ `TC-API-009`） |
| 提醒：排期、到点触发、去重、稍后提醒、取消与错过补发 | R4 截止时间/提醒排期、触发、补发、中心、变更（`TC-API-014` ~ `TC-API-019`） |
| 自定义筛选视图：CRUD、计数、校验与上限 | R6 视图校验、CRUD/持久化、筛选组合（`TC-API-024` ~ `TC-API-026`） |
| 批量操作与撤销：移动、优先级、日期、完成生成下一期、取消完成回滚与删除 | R7 批量原子性、撤销快照、批量删除/清除与重复任务（`TC-API-027` ~ `TC-API-029`） |
| 任务模板：CRUD、复用排序、校验与项目删除后的自动改挂 | R9 模板校验、选择器/最近使用、项目删除改挂（`TC-API-031`、`TC-API-032`） |
| 导出、CSV、覆盖恢复、校验失败不改数据与旧版本备份迁移 | R10 导出 JSON/CSV、校验、原子替换/迁移/提醒重排（`TC-API-033` ~ `TC-API-036`） |
| 旧数据库文件可自动迁移新增列 | 全局迁移（`TC-API-003`） |

### E2E：`e2e/cases.json`（53 条） → `e2e/*.spec.js`（12 个 test）

| 测试文件 | 测试名 | 主要覆盖模块/用例 |
| --- | --- | --- |
| `planning.spec.js` | 智能日期视图：空状态、计数、范围与新建后自动切换 | R1 计划视图（`TC-E2E-003` ~ `TC-E2E-006` 等） |
| | 子任务：创建、内联勾选、全部完成提示、父任务确认与子任务搜索 | R3 子任务（`TC-E2E-012` ~ `TC-E2E-017` 等） |
| | 重复任务：完成生成下一期、取消完成回滚、跳过本次与结束重复 | R2 重复任务（`TC-E2E-007` ~ `TC-E2E-011` 等） |
| `efficiency.spec.js` | 快速添加：解析预览、字段落库、未知项目阻止、IME 保护与撤销 | R5 快速录入（`TC-E2E-025` ~ `TC-E2E-028`） |
| | 自定义筛选视图：保存、刷新保持、已修改、还原、更新、重命名与删除 | R6 自定义视图（`TC-E2E-029` ~ `TC-E2E-033`） |
| | 自定义视图空状态：提供清除筛选与编辑视图入口 | R6 空状态 |
| | 批量操作与撤销：选择、完成确认、全选、移动、优先级、删除与清除已完成 | R7 批量操作与撤销（`TC-E2E-034` ~ `TC-E2E-039`） |
| `advanced.spec.js` | 提醒中心：到点触发、未读数、全部已读与完成任务 | R4 提醒中心（`TC-E2E-020` ~ `TC-E2E-024`） |
| | 日历视图：月视图、更多任务、未排期拖拽改期、勾选已完成与新建预填 | R8 日历（`TC-E2E-040` ~ `TC-E2E-043`） |
| | 任务模板：创建、校验、从模板新建、最近使用、编辑与删除 | R9 任务模板（`TC-E2E-044` ~ `TC-E2E-046`） |
| | 数据与备份：下载 JSON/CSV、覆盖恢复替换现有数据、非法文件提示 | R10 数据与备份（`TC-E2E-047` ~ `TC-E2E-050`） |
| | 移动端切换日历后展示日程列表，并可新建任务 | R8 移动端日历 |

> 说明：既有自动化测试按模块/旅程组织，一个 test 覆盖多条 case（精确断言以测试代码为准）；未单独自动化的非功能项（如 1000 任务性能基线、多浏览器矩阵、axe 可访问性扫描）见用例 JSON 与后续计划。

## 运行与校验

```bash
cd todo-system

# 目录 / case JSON 契约校验（API/E2E 分离、类型纯净、测试文件存在、测试点回链）
python3 skills/test-code-generator/scripts/check_tests_layout.py \
  --root . --title "TaskFlow 新功能需求文档" --strict-cases

npm run test:api    # 最近结果：18 passed（含基线 9 个 + 本需求 9 个）
npm run test:e2e    # 最近结果：30 passed（含基线 18 个 + 本需求 12 个）

# 只跑本需求的 E2E
npm run test:e2e:req -- "新功能"
# 或直接传需求 e2e 目录
npx playwright test "tests/TaskFlow 新功能需求文档/e2e"
```

## 范围、假设与待确认

1. **范围**：全局规则 + R1~R10 共 10 项功能（4 个 P0、3 个 P1、3 个 P2）+ 非功能与兼容性要求。
2. **不包含**：探索池 3 个方向（共享项目与协作、键盘快捷键与命令面板、每周回顾）暂不排期。
3. **Q1~Q6 暂按文档「建议方案」作为预期基线**（文档状态为待评审）：Q1 `max(原截止日, 完成日)` 不补期；Q2 提醒依赖页面打开；Q3 完成父任务先确认再联动；Q4 V1 仅覆盖恢复；Q5 快速添加不解析重复；Q6 仅本地个人视图。
4. **接口命名**：`cases.json` 中接口名/参数为建议写法，以研发接口设计为准；实际实现已落地到 `server/`，如接口与建议写法不同，以当前实现为准并同步更新 `cases.json`。
5. **优先级判定规则**：全局规则、P0 功能（R1~R4）主路径/关键校验与回归用例为 P0；P0 次要场景、P1 功能（R5~R7）与性能基线为 P1；P2 功能（R8~R10）与兼容性/可访问性为 P2。
6. **回归影响**：R7 已将单任务删除改为「不弹确认 + 5 秒撤销」，基线 `tests/TaskFlow 基础功能/e2e/tasks.spec.js` 已按 v2 调整。
