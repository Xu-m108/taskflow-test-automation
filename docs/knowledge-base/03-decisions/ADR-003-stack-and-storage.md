# ADR-003：技术栈与存储选型

| 项目 | 内容 |
| --- | --- |
| 状态 | 已采纳（Accepted） |
| 日期 | 2026-12-17 |
| 范围 | `server/`、`public/`、`package.json` |
| 关联 | [系统架构](../01-system/architecture.md)、[API 与领域规则](../01-system/api-and-domain.md)、[ADR-002](ADR-002-e2e-test-architecture.md) |
| 复审触发 | 需要多用户 / 公网部署 / 更大数据量；Node 版本策略变化；前端复杂度显著上升 |

## 1. 背景

工作区原先只有一个纯前端、`localStorage` 存储的 `index.html` 待办清单。需要交付一个「像样的系统 + E2E 测试」：有真实后端、数据库持久化、可运行界面和自动化验证，同时满足：

- 单机即可运行、依赖尽量少、启动步骤简单；
- 有真实 API 与数据库，能支撑 E2E 全链路验证；
- 不破坏原有文件，结构清晰、便于阅读与扩展。

## 2. 备选方案与决策

| 维度 | 决策 | 备选方案 | 选择理由 |
| --- | --- | --- | --- |
| 运行时 | Node.js ≥ 22.5 | Node 18 + 第三方库 | `node:sqlite` 内置，无需编译原生模块；环境为 v22.22.1 |
| 后端框架 | Express 5 | Fastify / Koa / 纯 `http` | 生态成熟、路由与中间件简单直观，团队熟悉度高 |
| 数据库 | SQLite（内置 `node:sqlite` 同步 API） | PostgreSQL / MySQL / 文件 JSON / `better-sqlite3` | 单文件零运维、支持事务与外键、天然适合单机；`better-sqlite3` 需原生编译且 Node 版本兼容成本更高 |
| 前端 | 原生 HTML + CSS + JavaScript 单页应用，无构建 | React / Vue + Vite | 功能规模可控，零构建、零外部依赖、加载即用；便于聚焦测试本身 |
| E2E | Playwright Test + 本机 Chrome | Cypress / Puppeteer / Selenium | Playwright 自动等待、trace、`webServer`、多角色定位器、APIRequestContext 一体化 |
| API 测试 | Node 内置 `node:test` + `fetch` | Jest / Vitest + supertest | 零额外依赖、启动快；直接对 `createApp({db})` 发真实 HTTP 请求 |
| 依赖注入 | `createApp({ db, publicDir })` + `openDatabase()` | 全局单例 | 测试可注入 `:memory:` 数据库与任意目录，互不干扰 |

## 3. 决策细节

### 3.1 数据库

- 生产 / 本地默认文件 `data/todo.db`，启用 WAL 与外键；启动时 `CREATE TABLE IF NOT EXISTS` 并写入默认项目；首次启动自动创建目录。
- 当前没有 schema 版本表与迁移框架。若未来更改列 / 约束，需要引入迁移脚本（例如 `PRAGMA user_version` + 顺序迁移），并补迁移测试。
- 同步 API（`DatabaseSync`）使路由代码保持线性、易读；在单进程、低并发场景下足够。若引入高并发或长事务，应评估迁移到异步驱动或独立数据库。

### 3.2 前端

- 渲染全部通过 `document.createElement` + `textContent` 构建，避免拼接 HTML 带来的 XSS 风险。
- 状态集中在单一 `state` 对象；服务端是事实源，写操作后统一 `refreshData()`。
- 原生 `<dialog>` 提供焦点管理与遮罩；针对 `prefers-reduced-motion` 禁用动画。
- 无构建步骤意味着没有 TypeScript / 打包优化；若功能继续增长，可迁移到组件框架，但需保留语义化结构并复审定位策略（ADR-001）。

### 3.3 测试

- Playwright 使用系统 Chrome（`channel: 'chrome'`）避免下载浏览器；CI 环境需要预装 Chrome 或调整配置改用自带 Chromium。
- 测试不读取生产文件数据库，统一 `DB_PATH=:memory:`。

## 4. 影响

### 正面

- 生产依赖只有 `express` 一个；安装快、启动快；
- 启动一条命令，数据持久化开箱即用；
- 后端逻辑与 HTTP 层解耦，API 测试可直接使用内存库与随机端口；
- 代码量小，适合作为测试体系建设与方法论沉淀的载体。

### 负面 / 约束

- `node:sqlite` 在 Node 22 中仍属实验特性，启动脚本用 `--disable-warning=ExperimentalWarning` 抑制提示；升级 Node 时需要回归；
- 需要 Node ≥ 22.5，无法直接运行在更旧的 LTS 版本上；
- 单用户、无认证、无权限模型，不适合直接暴露公网；
- SQLite 单写者模型与同步 API 不适合高并发写入场景；
- 前端没有组件化 / 类型检查，规模变大后维护成本会上升；
- 没有数据库迁移机制；schema 变化需要手工处理或新增迁移工具。

## 5. 何时重新评估

- 需要公网部署、多用户、权限与审计 → 增加用户 / 会话、鉴权中间件，数据库评估 PostgreSQL；
- 需要高并发写入或水平扩展 → 替换 SQLite 为服务端数据库；
- Node 升级后 `node:sqlite` API 变化 → 评估固定版本或迁移到 `better-sqlite3`；
- 前端页面与状态显著膨胀 → 引入组件化 / 构建工具，并同步评估 E2E 定位策略与单元测试分层。

## 6. 关联

- [系统架构与模块职责](../01-system/architecture.md)
- [API 与领域规则](../01-system/api-and-domain.md)
- [ADR-002：E2E 测试架构](ADR-002-e2e-test-architecture.md)
