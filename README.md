# TaskFlow QA Automation

> 面向真实全栈应用的测试自动化项目：**48 条自动化用例**（30 E2E + 18 API）、分层测试、用例资产化与可复用工具链。

被测应用是一个可运行的待办事项系统（TaskFlow），本仓库的重点不是业务功能本身，而是围绕它建立的**测试设计、自动化执行、稳定性保障与知识沉淀**体系。

## 项目定位

- 不是「写完应用顺便补几条测试」，而是把测试当作一个可交付的工程系统：
  - 测试点 → 用例 JSON → 可执行测试 → 运行器 → 报告 / 归档，全链路可追溯。
  - 按需求标题分目录，API 与 E2E 严格分离，新增需求不污染基线。
- 覆盖两轮产品迭代：
  - v1 基础功能：任务 CRUD、项目、筛选、搜索、排序、统计、移动端与可访问性。
  - v2 新功能：日期视图、重复任务、子任务、提醒、自然语言快速录入、自定义视图、批量撤销、日历、模板、备份。
- 被测应用为自研示例，测试代码按黑盒方式通过 HTTP / 浏览器驱动，不依赖组件内部实现。

## 测试架构

```text
需求 / 测试点
    │
    ├── test-points/                 # 测试设计资产：验证什么
    │
    ├── tests/<需求标题>/
    │   ├── api/cases.json           # API 用例（TC-API-xxx）
    │   ├── api/*.test.js            # node:test + 真实 HTTP + 内存 SQLite
    │   ├── e2e/cases.json           # E2E 用例（TC-E2E-xxx）
    │   └── e2e/*.spec.js            # Playwright + 真实 Chrome
    │
    ├── scripts/e2e-run.mjs          # 按需求 / 单条用例运行器
    │
    └── playwright-report / trace    # 报告、失败现场
```

分层原则：

- **API 测试**回答「契约与业务规则是否正确」：状态码、字段校验、错误码、排序 / 筛选口径、数据落库、事务与约束。
- **E2E 测试**回答「真实用户能否完成目标」：表单交互、弹窗、焦点、空状态、统计联动、刷新持久化、移动端布局、错误提示。
- 两者不互相替代；API 测试快而稳，E2E 覆盖跨层旅程。

## 快速开始

```bash
npm install
npm start                 # http://127.0.0.1:3000

npm test                  # API + E2E
npm run test:smoke        # 冒烟：5 API + 8 E2E，约 11s
npm run test:regression   # 全量回归：18 API + 30 E2E
npm run test:api          # 仅 API：18 条
npm run test:e2e          # 仅 E2E：30 条（约 47s，1 worker）

# 按需求运行（关键字模糊匹配 tests/ 下的需求目录）
npm run test:e2e:req -- "新功能"
npm run test:e2e:req -- "TaskFlow 基础功能"

# 单条用例：按名称或「文件:行号」
npm run test:e2e:case -- "提醒中心"
npm run test:e2e:case -- "tests/TaskFlow 新功能需求文档/e2e/advanced.spec.js:25" --headed

npm run test:e2e:ui       # Playwright UI 模式
npm run test:e2e:report   # 查看最近一次 HTML 报告
```

环境要求：Node.js ≥ 22.5（使用内置 `node:sqlite`），本机 Google Chrome。

## 覆盖与指标

| 指标 | 数量 |
| --- | ---: |
| 可执行自动化用例 | **48**（30 E2E + 18 API） |
| v2 需求 case JSON | **90**（37 API + 53 E2E） |
| 测试点 | **135**（v1 68 + v2 67） |
| E2E 单轮耗时 | 约 **47s**（1 worker，本机 Chrome） |
| 需求目录 | 2 个（基础功能 / 新功能需求文档） |

覆盖范围：

- 基础功能：任务 CRUD、完成状态、项目、筛选、搜索、排序、统计、日期语义、错误处理、移动端与可访问性。
- 新功能：R1 日期视图、R2 重复任务、R3 子任务、R4 截止时间与提醒、R5 快速录入、R6 自定义视图、R7 批量操作与撤销、R8 日历、R9 模板、R10 导出导入与备份。

## 设计决策

- **按需求分目录**：`tests/<需求标题>/{api,e2e}`，API 与 E2E 分 JSON、分测试文件；基线测试保留为回归，不被新需求覆盖。
- **数据隔离**：每个 E2E 用例开始前通过真实 API `resetData()` 清理任务、视图、模板与自定义项目；测试服务使用 `:memory:` SQLite，每次运行都是全新数据。
- **自动起服务**：Playwright `webServer` 以 `PORT=4173 DB_PATH=:memory:` 启动真实服务，`reuseExistingServer: false`，不污染本机数据。
- **定位策略**：以 `getByRole` / 可访问名称 / `label` / `placeholder` 为主，避免 DOM 层级与 `nth-child`；定位契约见 [ADR-001](docs/knowledge-base/03-decisions/ADR-001-locator-strategy.md)。
- **失败可诊断**：失败保留 trace 与截图；需要演示时可用 `E2E_SLOW_MO`、`E2E_VIDEO`。
- **运行器**：`scripts/e2e-run.mjs` 支持按需求目录与单条用例运行，额外参数透传给 Playwright。
- **为什么 API / E2E 分开**：职责、成本与稳定性不同，详见 [ADR-002](docs/knowledge-base/03-decisions/ADR-002-e2e-test-architecture.md)。

## 工具链与 Skills

| 工具 | 作用 |
| --- | --- |
| `scripts/e2e-run.mjs` | 按需求 / 单条用例运行，支持 headed、slow-mo、debug 参数透传 |
| `skills/test-code-generator` | 需求文档 → 测试点 → case JSON → 可执行测试，并做结构校验 |
| `skills/test-case-xmind` | case JSON → 带优先级与 API/E2E 标签的多工作表 Xmind |
| `skills/page-scanner` | 写 E2E 前扫描页面结构，输出推荐定位与弱定位清单 |
| `skills/test-knowledge-archive` | 测试完成后归档真实运行证据，回写知识库 |

Skills 的详细说明见 [skills/README.md](skills/README.md)。

## 目录结构

```text
.
├── server/                  # 被测应用：Express 5 + SQLite
├── public/                  # 被测应用：原生 HTML / CSS / JS
├── tests/
│   ├── TaskFlow 基础功能/   # v1 基线（9 API + 18 E2E）
│   ├── TaskFlow 新功能需求文档/  # v2 需求（9 API + 12 E2E + case JSON）
│   └── support/helpers.js   # resetData、openApp、taskRow 等共享 helpers
├── test-points/             # 测试点（v1 模块 + v2 需求目录）
├── test-cases/              # Xmind 测试用例产物
├── skills/                  # 4 个可复用测试 Skills
├── scripts/                 # E2E 运行器
├── docs/
│   ├── requirements/        # 需求摘要（仓库内可追溯）
│   ├── knowledge-base/      # 系统设计、E2E 手册、定位策略、ADR、复盘
│   └── screenshots/         # 界面截图
├── playwright.config.js
├── package.json
└── PRODUCT.md               # 被测应用说明（功能、API、数据模型）
```

## 已知边界与后续

- 当前 E2E 串行执行（`workers: 1`），优先保证共享内存库下的稳定性；后续可按 worker 分配独立 DB / 端口再并行。
- 当前仅覆盖本机 Chrome；多浏览器矩阵与可访问性扫描（axe）在后续计划中。
- API 测试在进程内启动真实 Express + 内存库（白盒启动、黑盒断言）；如需完全解耦，可改为 spawn 独立进程。
- 「提效」尚未建立手工回归基线；目前只陈述可复现的事实：48 条用例、单轮约 47s、一条命令运行。
- CI：见 `.github/workflows/test.yml`（API + E2E，失败上传报告）。

## 文档索引

- [被测应用说明](PRODUCT.md)
- [tests 目录说明](tests/README.md)
- [测试点清单](test-points/README.md)
- [Xmind 用例目录](test-cases/README.md)
- [工程知识库](docs/knowledge-base/README.md)
- [E2E 测试手册](docs/knowledge-base/02-testing/e2e-playbook.md)
- [需求摘要：TaskFlow 新功能](docs/requirements/taskflow-v2.md)
