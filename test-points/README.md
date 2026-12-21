# 测试点清单（Test Points）

> 测试点是**测试设计资产**，与知识库、可执行用例分开管理：测试点回答「验证什么」，测试用例回答「怎么验证」。
> 本目录是 TaskFlow 测试点的唯一事实源；用例目录见 [test-case-catalog.md](../docs/knowledge-base/02-testing/test-case-catalog.md)。

- 当前版本：v1.3（2026-12-18：测试点改为**会话内 Markdown 审查**，不再导出 Xmind；测试用例以 Xmind 交付）
- 测试点总数：**68**
- 覆盖状态：**54 已覆盖 · 4 部分覆盖 · 10 未覆盖**
- 下游自动化（按需求分目录，见 [tests/README.md](../tests/README.md)）：
  - v1 基线：`tests/TaskFlow 基础功能/e2e/*.spec.js`（18 个 E2E）、`tests/TaskFlow 基础功能/api/api.test.js`（9 个 API）
  - v2 需求：`tests/TaskFlow 新功能需求文档/e2e/*.spec.js`（12 个 E2E，覆盖 53 条 E2E 用例）、`tests/TaskFlow 新功能需求文档/api/features.test.js`（9 个 API，覆盖 37 条 API 用例）

## 1. 目录结构

```text
test-points/
├── README.md                           # 总览、流程、评审规则、维护约定
├── 01-initial-and-defaults.md          # 初始状态与默认数据（TP-01 ~ TP-03）
├── 02-task-creation.md                 # 任务创建（TP-04 ~ TP-13）
├── 03-task-edit-delete.md              # 任务编辑与删除（TP-14 ~ TP-18）
├── 04-completion-and-clear.md          # 完成状态与批量清除（TP-19 ~ TP-25）
├── 05-filter-search-sort.md            # 筛选、搜索与排序（TP-26 ~ TP-33）
├── 06-projects.md                      # 项目管理（TP-34 ~ TP-42）
├── 07-stats-and-dates.md               # 统计与日期（TP-43 ~ TP-46）
├── 08-errors-and-protocol.md           # 异常处理与协议（TP-47 ~ TP-50）
├── 09-mobile-and-accessibility.md      # 移动端与可访问性（TP-51 ~ TP-54）
├── 10-gaps.md                          # 待补充测试点（TP-55 ~ TP-68）
├── TEMPLATE.md                         # 新增测试点模块 / 条目的模板
└── TaskFlow 新功能需求文档/            # 需求级测试点：按需求标题建同名文件夹
    ├── test-points.json                # 结构化测试点（供校验与 Xmind 回链）
    └── test-points.md                  # 该需求的测试点文档（由拆分后的用例 JSON 生成并回链）
```

> **需求级目录约定**：每收到一个新需求，按需求标题在 `tests/<需求标题>/`、`test-points/<需求标题>/`、`test-cases/<需求标题>/` 下建同名文件夹；测试点放 `test-points/<需求标题>/`（`test-points.json` + `test-points.md`）；可执行测试与 case JSON 放 `tests/<需求标题>/`（`meta.json`、`api/cases.json` + `api/*.test.js`、`e2e/cases.json` + `e2e/*.spec.js`、`README.md`）；Xmind 产物放 `test-cases/<需求标题>/exports/`。API 与 E2E 的 case JSON 与测试文件严格分目录、分文件，不同需求不混放。详见 [tests/README.md](../tests/README.md) 与 [测试用例 Xmind 交付规范](../docs/knowledge-base/02-testing/test-case-xmind-convention.md)。

## 2. 模块索引与覆盖统计

| 文件 | 模块 | 编号范围 | 总数 | ✅ 已覆盖 | ◐ 部分 | ○ 未覆盖 | 主要关联用例 |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| [01](01-initial-and-defaults.md) | 初始状态与默认数据 | TP-01 ~ TP-03 | 3 | 3 | 0 | 0 | E2E-01、E2E-11、E2E-18、API-01 |
| [02](02-task-creation.md) | 任务创建 | TP-04 ~ TP-13 | 10 | 10 | 0 | 0 | E2E-02、E2E-03、E2E-06、E2E-12、E2E-17、API-02 |
| [03](03-task-edit-delete.md) | 任务编辑与删除 | TP-14 ~ TP-18 | 5 | 5 | 0 | 0 | E2E-04、API-05、API-06 |
| [04](04-completion-and-clear.md) | 完成状态与批量清除 | TP-19 ~ TP-25 | 7 | 7 | 0 | 0 | E2E-05、E2E-07、E2E-15、API-05、API-06、API-08 |
| [05](05-filter-search-sort.md) | 筛选、搜索与排序 | TP-26 ~ TP-33 | 8 | 8 | 0 | 0 | E2E-08、E2E-09、E2E-10、API-03、API-04 |
| [06](06-projects.md) | 项目管理 | TP-34 ~ TP-42 | 9 | 9 | 0 | 0 | E2E-11、E2E-12、E2E-13、E2E-14、E2E-15、API-07 |
| [07](07-stats-and-dates.md) | 统计与日期 | TP-43 ~ TP-46 | 4 | 4 | 0 | 0 | E2E-01、E2E-07、API-01、API-08 |
| [08](08-errors-and-protocol.md) | 异常处理与协议 | TP-47 ~ TP-50 | 4 | 4 | 0 | 0 | E2E-16、E2E-17、API-02、API-05、API-09 |
| [09](09-mobile-and-accessibility.md) | 移动端与可访问性 | TP-51 ~ TP-54 | 4 | 4 | 0 | 0 | E2E-01、E2E-02、E2E-03、E2E-05、E2E-16、E2E-17、E2E-18 |
| [10](10-gaps.md) | 缺口 / Backlog | TP-55 ~ TP-68 | 14 | 0 | 4 | 10 | 待补 |
| **合计** |  | TP-01 ~ TP-68 | **68** | **54** | **4** | **10** | E2E-01 ~ E2E-18、API-01 ~ API-09 |

状态图例：`✅ 已覆盖`（自动化验证）/ `◐ 部分覆盖` / `○ 未覆盖`。优先级：`P0` 核心主流程 / `P1` 重要规则与体验 / `P2` 改进项或较低风险。

## 3. 工作流程：测试点先行，再写用例

```text
需求 / 原型 / 接口设计 / Bug 修复
  → ① 更新 test-points/（新增或修改 TP，写清验证预期、优先级、建议层级）
  → ② 评审 Gate：产品 + 开发 + 测试确认测试点（范围、预期、缺口、层级划分）
  → ③ 编写 / 修改用例（tests/<需求标题>/e2e/*.spec.js 或 tests/<需求标题>/api/*.test.js；并更新同目录 cases.json）
  → ④ 回填用例目录（E2E-xx / API-xx）与测试点状态
  → ⑤ 执行测试，评审通过后合入
```

### 审查机制约定

- **新需求 / 业务规则变更**：必须先出测试点并获得审查确认，再写自动化用例；审查不通过或范围未定，不进入编码。
- **Bug 修复 / 纯回归补充**：可以直接补「测试点 + 回归用例」，在提交说明 / 汇报中列出，事后审查即可，避免拖慢修复。
- **重构 / 文案 / 样式修改**：只更新受影响的测试点与断言，不需要逐条重新评审；涉及行为变化时按新需求处理。
- **审查时重点看**：
  1. 核心主流程（P0）是否齐全、预期是否与业务一致；
  2. 空值 / 边界 / 非法值 / 状态迁移 / 取消与重复操作是否覆盖；
  3. 破坏性操作的确认、取消、级联影响、数据持久化是否明确；
  4. 哪些走 API、哪些走 E2E、哪些暂不自动化，理由是否合理；
  5. 新增的 `○ 未覆盖` / `◐ 部分覆盖` 是否被记录并有人认领。

更细的逐项检查清单见 [TEMPLATE.md](TEMPLATE.md) 第 4 节。

### 历史情况说明

本轮最初交付时是「按功能与风险直接写自动化用例」，没有在写用例前先产出测试点；2026-12-17 事后补录了测试点清单，2026-12-18 将其拆分为本独立目录。后续迭代按上一节的流程执行。

## 4. 测试点设计方法

| 方法 | 说明 | 本项目示例 |
| --- | --- | --- |
| 功能拆解 | 按模块 / 用户操作拆出正向主流程 | 创建任务、编辑任务、删除项目、清除已完成 |
| 等价类 | 划分有效 / 无效等价类，各取代表 | 合法优先级 `high / medium / low`；非法值 `urgent`；项目存在 / 不存在 |
| 边界值 | 最小值、最大值、刚越界、空值 | 标题空 / 纯空格 / 100 字 / 101 字；备注 1000 / 1001；项目名 30 / 31 |
| 状态迁移 | 状态切换与反向切换 | 未完成 ↔ 已完成；`completedAt` 写入 / 保留 / 清空；完成后不再逾期 |
| 判定表 / 组合 | 多条件组合 | 状态筛选 + 优先级 + 搜索叠加；排序 + 筛选；项目视图 vs 全局视图 |
| 分支与逆向 | 取消、回退、重复操作、幂等 | 删除 / 清除先取消再确认；重复标记完成；删除后再次删除 404 |
| 错误猜测 | 异常路径、协议错误、注入类输入 | 非法 JSON、数组请求体、超大请求体、LIKE 通配符 `%` `_` `\` |
| 数据一致性 | 界面与数据是否一致 | 界面断言 + 刷新持久化 + API 核对落库字段 |
| 体验与可访问性 | 焦点、提示、键盘、移动端 | 弹窗自动聚焦、Esc 关闭、`aria-invalid`、移动端抽屉 |
| 安全与健壮性 | 输入安全、服务异常、网络异常 | XSS 文本渲染、参数化 SQL、500 错误横幅与重试（见缺口清单） |

## 5. 与下游资产的对应关系

| 资产 | 位置 | 关系 |
| --- | --- | --- |
| 测试点（本目录） | `test-points/` | 上游：定义「验证什么」 |
| 测试用例目录与追踪矩阵 | [docs/knowledge-base/02-testing/test-case-catalog.md](../docs/knowledge-base/02-testing/test-case-catalog.md) | 中游：`E2E-xx` / `API-xx` 编号与追踪（TaskFlow 已有用例） |
| 测试用例 Xmind 交付规范 | [docs/knowledge-base/02-testing/test-case-xmind-convention.md](../docs/knowledge-base/02-testing/test-case-xmind-convention.md) | 新需求：测试点确认后生成 `.xmind` 测试用例，标注优先级 + API/E2E |
| 可执行 E2E 用例 | `tests/<需求标题>/e2e/*.spec.js`（如 `tests/TaskFlow 新功能需求文档/e2e/`） | 下游：浏览器端真实操作 |
| 可执行 API 用例 | `tests/<需求标题>/api/*.test.js`（如 `tests/TaskFlow 新功能需求文档/api/features.test.js`） | 下游：接口契约与边界 |
| E2E 手册 | [docs/knowledge-base/02-testing/e2e-playbook.md](../docs/knowledge-base/02-testing/e2e-playbook.md) | 写法、命令、排障、稳定性治理 |
| 测试点模板 | [TEMPLATE.md](TEMPLATE.md) | 新增模块 / 测试点时复制 |

## 6. 会话审查与交付方式（2026-12-18 调整）

### 6.1 测试点：会话内 Markdown 审查，不用 Xmind

- 新需求的测试点直接在会话中输出 Markdown 表格供审查，不生成 Xmind；
- 建议表格列：`编号（TP-xx）`、`模块`、`验证预期`、`优先级（P0/P1/P2）`、`建议类型（API / E2E / API + E2E）`、`来源（文档章节 / 接口）`；
- 审查确认后，再把测试点落到 `test-points/<需求>/`（或本项目对应模块文件）并进入用例编写；
- 之前生成过的 `test-points/exports/TaskFlow-测试点导图.xmind`、`scripts/test_points_to_xmind.py` 与 `npm run test-points:xmind` 已移除，不再维护测试点 Xmind。

### 6.2 测试用例：使用 Xmind 交付

测试点经用户确认后，测试用例以 `.xmind` 文件交付，规范见：

- [测试用例 Xmind 交付规范](../docs/knowledge-base/02-testing/test-case-xmind-convention.md)
- 通用生成器：`scripts/xmind_writer.py`（Python 标准库，多 Sheet + 标签 + 备注；已用 Xmind 27.01.05089 验证格式）
- 关键要求：
  - 每个用例节点强制带 **优先级标签**（`P0` / `P1` / `P2`）与 **类型标签**（`API` / `E2E`）；
  - API 用例与 E2E 用例分工作表存放，并分别使用 `TC-API-xxx` / `TC-E2E-xxx` 编号；
  - 用例节点包含接口 / 步骤 / 预期结果，以及关联的 `TP-xx` 测试点。

## 7. 维护规则

1. 新增测试点使用下一个连续编号（`TP-69` 起），**不复用**已删除编号；删除时在条目上标注「已废弃」并写明原因与替代编号。
2. 新增业务模块时，新建 `11-xxx.md`（按序号顺延）并在本 README 的目录结构与统计表中登记；表格式与现有模块保持一致。
3. 测试点状态变化（`○ → ◐ → ✅`）时，同步更新所属模块文件、本 README 统计表和用例目录。
4. 每条自动化用例至少回链一个测试点；P0 测试点必须有自动化覆盖，或明确说明手工验证方式与原因。
5. 修复 Bug 时新增能复现问题的测试点，并配回归用例。
6. 新需求的测试点先在会话中审查，不生成 Xmind；审查通过后生成的测试用例使用 Xmind，并按[交付规范](../docs/knowledge-base/02-testing/test-case-xmind-convention.md)标注优先级与 API / E2E 类型。
7. 每季度复审 `10-gaps.md`，按风险决定哪些缺口进入下个迭代。

## 8. 变更记录

| 日期 | 版本 | 变更 | 说明 |
| --- | --- | --- | --- |
| 2026-12-17 | v1.0 | 创建 | 在知识库中事后补录测试点清单（68 个测试点） |
| 2026-12-18 | v1.1 | 拆分目录 | 从 `docs/knowledge-base/02-testing/test-points.md` 拆分为独立 `test-points/` 目录，按模块分文件；明确「测试点先行 + 审查 Gate」流程 |
| 2026-12-18 | v1.2 | 增加 Xmind 导出（已废弃） | 曾生成测试点 `.xmind` 并通过 Xmind 27 打开验证；v1.3 起不再使用 |
| 2026-12-18 | v1.3 | 流程调整 | 测试点改为会话内 Markdown 审查、不生成 Xmind；测试用例改为 Xmind 交付，节点强制标注优先级 + API/E2E。移除测试点 Xmind 导出文件与 `test_points_to_xmind.py`，保留通用 `scripts/xmind_writer.py` |
