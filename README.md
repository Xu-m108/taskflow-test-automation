# TaskFlow · 待办事项管理系统

一个可直接运行的全栈待办事项管理系统：**REST API + SQLite 持久化 + 响应式 Web 界面 + Playwright E2E 测试**。

系统位于独立目录 `todo-system/`，不会影响工作区里原有的本地待办清单 `index.html` 与 `待办清单.app`。

![桌面端界面](docs/screenshots/desktop.png)

## 功能一览

- **任务管理**：新建、编辑、删除、标记完成 / 取消完成；支持标题（≤100 字）、备注（≤1000 字）、所属项目、优先级（高 / 中 / 低）、截止日期。
- **项目管理**：默认项目「工作 / 个人 / 学习」；支持新建（8 种颜色）、重命名、换色、删除；删除含任务的项目会二次确认并级联删除任务，且至少保留一个项目。
- **筛选与排序**：按状态（全部 / 进行中 / 已完成）、优先级、项目筛选；按标题或备注搜索；支持「最新创建 / 截止日期最近 / 优先级最高」排序。
- **统计面板**：全部任务、进行中（含今日到期数）、已完成与完成率、已逾期；统计随当前项目切换，进度卡片实时联动。
- **日期语义**：今天到期、明天到期、已逾期、已完成（不再计入逾期）；统计的「今天」由浏览器本地日期传入，避免跨时区口径不一致。
- **可靠体验**：表单前端 + 后端双重校验；删除 / 清除等破坏性操作统一二次确认；接口失败有错误提示、重试与降级处理；操作结果以 Toast 反馈。
- **响应式**：桌面端固定侧边栏，移动端（≤960px）抽屉式侧边栏、卡片与任务列表自适应。
- **可访问性**：语义化标签、原生 `<dialog>` 焦点管理、按钮 `aria-label`、`role="alert"` 错误提示、`prefers-reduced-motion` 支持。
- **安全性**：SQL 全部参数化（排序字段走白名单）、LIKE 通配符转义、所有用户输入用 `textContent` 渲染以防 XSS、请求体大小限制 100KB。

| 任务对话框 | 移动端 |
| --- | --- |
| ![任务对话框](docs/screenshots/task-dialog.png) | ![移动端界面](docs/screenshots/mobile.png) |

移动端抽屉导航：

<img src="docs/screenshots/mobile-sidebar.png" width="300" alt="移动端侧边栏抽屉" />

## 技术栈

| 层 | 选型 |
| --- | --- |
| 运行时 | Node.js ≥ 22.5（使用内置 `node:sqlite`，开发与验证环境为 v22.22.1） |
| 后端 | Express 5 + 内置 `http`，REST JSON API |
| 数据库 | SQLite（`node:sqlite` 同步 API，文件默认 `data/todo.db`，测试使用 `:memory:`） |
| 前端 | 原生 HTML + CSS + JavaScript（无构建步骤、无框架、无外部资源） |
| E2E 测试 | Playwright Test（使用本机 Google Chrome，`channel: 'chrome'`） |
| API 测试 | Node.js 内置 `node:test` + `fetch` |

## 快速开始

```bash
cd todo-system
npm install
npm start
```

打开 <http://127.0.0.1:3000>。首次启动会自动创建 `data/todo.db` 并写入三个默认项目；再次启动数据仍在。

可用环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 监听端口 |
| `HOST` | `127.0.0.1` | 监听地址；局域网访问可设为 `0.0.0.0` |
| `DB_PATH` | `data/todo.db` | SQLite 文件路径，设为 `:memory:` 表示内存数据库 |

```bash
# 自定义端口与数据库位置
PORT=8080 DB_PATH=/tmp/todo.db npm start

# 开发模式（文件变更自动重启）
npm run dev
```

## 测试

```bash
npm test            # 依次运行 API 测试 + E2E 测试
npm run test:api    # 仅 API 测试（9 个用例）
npm run test:e2e    # 仅 E2E 测试（18 个用例，真实 Chrome，无头）
E2E_SLOW_MO=250 npx playwright test --headed --workers=1  # 有头慢速演示，可肉眼观看每一步操作
E2E_VIDEO=on E2E_SLOW_MO=250 npx playwright test --headed --workers=1  # 录制每个用例的视频（webm）
npm run test:e2e:ui # Playwright UI 模式，便于调试
npm run test:e2e:report # 查看最近一次 HTML 报告
```

最近一次完整运行结果：

- API 测试：**9 passed**
- E2E 测试：**18 passed**（约 19s，1 worker）

### E2E 测试是怎么跑的

- Playwright 的 `webServer` 会自动启动真实服务：`PORT=4173 DB_PATH=:memory:`，因此**每次运行都是全新数据库**，不会污染本机数据；`reuseExistingServer: false` 保证不复用旧进程。
- 用例串行执行（`workers: 1`），每个用例开始前通过 `tests/e2e/helpers.js` 的 `resetData()` 调用真实 API 清理任务、自定义项目并恢复默认项目，用例之间完全独立。
- 测试全部通过**用户可见的角色 / 标签 / 文本**定位（`getByRole`、`getByLabel`、`getByRole('dialog')` 等），不依赖 CSS 类名或内部函数；等待全部使用自动等待断言，没有固定 sleep。
- 断言覆盖界面、统计、URL 刷新后的持久化，并在关键路径再用 API 核对落库字段。
- 失败时自动保留 trace、截图，位于 `test-results/`；HTML 报告位于 `playwright-report/`。

> 默认使用本机已安装的 Google Chrome（`playwright.config.js` 中 `channel: 'chrome'`）。如果机器没有 Chrome，可安装 Chrome，或删除该行后执行 `npx playwright install chromium` 改用 Playwright 自带浏览器。

### E2E 用例清单

| 文件 | 用例 | 覆盖点 |
| --- | --- | --- |
| `tests/e2e/tasks.spec.js` | 首次访问展示空状态、默认项目与零统计 | 初始渲染、默认项目、统计 / 进度 / 禁用态 |
| | 创建任务：完整信息入库、实时统计并在刷新后保留 | 对话框表单、项目 / 优先级 / 日期、徽标、统计与侧边栏计数、刷新持久化、API 核对 |
| | 表单校验：空标题与纯空格被拦截，Escape 可关闭对话框 | 前端校验、错误提示与 `aria-invalid`、输入后错误自动消失、键盘关闭、无脏数据 |
| | 编辑与删除任务：修改字段、取消删除与确认删除 | 回填表单、改标题 / 备注 / 项目 / 优先级 / 清空日期、编辑校验、取消与确认删除、刷新持久化 |
| | 完成状态：勾选 / 取消、按状态筛选与清除已完成 | 勾选与取消、完成率、进度、全部 / 进行中 / 已完成筛选、空状态、批量清除的取消与确认 |
| | 在空筛选视图下新建任务：自动重置筛选并立即展示新任务 | 搜索无结果 / 已完成视图 / 优先级筛选下新建，自动重置筛选并显示新任务 |
| | 截止日期：今天到期 / 已逾期徽标与逾期统计随完成状态更新 | 逾期 / 今天 / 无日期徽标、逾期统计高亮、完成后不再逾期 |
| `tests/e2e/filters.spec.js` | 按优先级筛选只影响列表，不改变统计口径 | 优先级筛选、与状态 / 搜索叠加、空状态、清除筛选、统计不随筛选变化 |
| | 搜索匹配标题与备注，清空后恢复列表 | 备注搜索、标题搜索、无结果、清空恢复 |
| | 排序：按截止日期最近与按优先级最高 | 默认排序、两种排序、已完成沉底与空日期处理、刷新后回到默认排序 |
| `tests/e2e/projects.spec.js` | 创建项目后自动切换，在项目内新建任务并编辑项目 | 新建项目（名称 + 颜色）、自动进入项目视图、空状态新建默认项目、编辑名称与颜色、任务徽标同步 |
| | 在项目视图新建任务时改选其他项目，保存后自动切到目标任务所属项目 | 跨项目创建后的视图切换与统计更新 |
| | 项目名称重复或为空时给出错误提示 | 项目表单前端校验、服务端 409 重名提示与错误清除 |
| | 删除项目：先取消，再确认并级联删除项目内任务 | 删除确认文案（含任务数）、取消、确认、级联删除任务、回到所有任务、刷新后不复活 |
| | 项目视图下统计独立，清除已完成只影响当前项目 | 项目维度统计 / 进度 / 计数、按项目清除已完成、切换项目与全局视图、刷新持久化 |
| `tests/e2e/ui.spec.js` | 加载失败时展示错误提示，点击重试后恢复 | 拦截任务接口返回 500、错误横幅、隐藏旧列表 / 空状态、重试恢复 |
| | 创建任务接口失败时保留对话框并展示服务端错误 | POST 返回 400 字段错误、保留用户输入与对话框、错误标记、取消后仍可用 |
| | 移动端（390×844）侧边栏以抽屉形式打开，可切换项目并自动收起 | 移动端布局、抽屉打开 / 遮罩关闭、切换项目收起、默认项目选择、返回所有任务 |

API 测试位于 `tests/api/api.test.js`，覆盖健康检查、默认数据、字段校验与默认值、筛选 / 搜索 / 排序、LIKE 通配符转义、完成状态与 `completedAt`、删除与清除已完成、项目 CRUD 约束（重名、非空项目、最后一个项目）、统计口径、非法 JSON / 超大请求体等协议边界。

## 项目结构

```text
todo-system/
├── server/
│   ├── index.js          # 进程入口：读取环境变量、打开数据库、监听端口、优雅退出
│   ├── app.js            # createApp({ db, publicDir })：全部 REST 路由、校验与统一错误处理
│   └── db.js             # openDatabase()：建表、索引、默认项目种子数据
├── public/
│   ├── index.html        # 单页界面与三个原生 <dialog>（任务 / 项目 / 确认）
│   ├── styles.css        # 设计变量、桌面与移动端响应式样式
│   └── app.js            # 状态管理、API 封装、渲染、事件委托、Toast / 确认框
├── tests/
│   ├── api/api.test.js   # node:test API 测试
│   └── e2e/
│       ├── helpers.js    # resetData、createTask、taskRow、日期工具等
│       ├── tasks.spec.js
│       ├── filters.spec.js
│       ├── projects.spec.js
│       └── ui.spec.js
├── test-points/          # 测试点清单（独立目录，按模块分文件；见 test-points/README.md）
│   ├── README.md         # 总览、流程、审查机制、统计、会话审查规则
│   ├── 01-*.md ~ 09-*.md # 各模块测试点（TP-01 ~ TP-54）
│   ├── 10-gaps.md        # 缺口 / Backlog（TP-55 ~ TP-68）
│   └── TEMPLATE.md       # 新增测试点模板
├── scripts/
│   └── xmind_writer.py   # 通用 Xmind 写入器（Python 标准库，多 Sheet + 标签，用于生成测试用例 .xmind）
├── docs/
│   ├── screenshots/      # 界面截图
├── playwright.config.js
├── package.json
└── README.md
```

## API 说明

所有接口以 `/api` 为前缀，请求 / 响应均为 JSON（`DELETE /api/tasks/:id` 返回 `204`）。错误统一格式：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请输入任务标题",
    "fields": { "title": "请输入任务标题" }
  }
}
```

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查 |
| `GET` | `/api/projects` | 项目列表，含 `taskCount`、`activeCount` |
| `POST` | `/api/projects` | 新建项目：`{ name, color? }`；名称 1–30 字、大小写不敏感唯一；返回 `201` |
| `PATCH` | `/api/projects/:id` | 修改项目 `name` / `color` |
| `DELETE` | `/api/projects/:id?force=true` | 删除项目；含任务且未带 `force=true` 返回 `409 PROJECT_NOT_EMPTY`；最后一个项目返回 `409 LAST_PROJECT` |
| `GET` | `/api/stats?projectId=&today=` | 统计：`total / active / completed / overdue / dueToday / completionRate`；`today` 为 `YYYY-MM-DD`（默认服务器本地日期） |
| `GET` | `/api/tasks` | 查询任务，支持 `status=all\|active\|completed`、`priority=low\|medium\|high`、`projectId`、`q`（匹配标题或备注）、`sort=created_desc\|due_asc\|priority_desc` |
| `POST` | `/api/tasks` | 新建任务：`{ title, projectId, notes?, priority?, dueDate? }`；返回 `201` |
| `PATCH` | `/api/tasks/:id` | 局部更新任意字段（含 `completed`）；标记完成写入 `completedAt`，取消完成清空；`dueDate: null` 可清除日期 |
| `DELETE` | `/api/tasks/:id` | 删除任务，返回 `204` |
| `POST` | `/api/tasks/clear-completed` | 清除已完成任务：`{ projectId? }`；返回 `{ deleted }` |

任务响应示例：

```json
{
  "id": 1,
  "title": "撰写季度复盘报告",
  "notes": "整理 Q4 数据与下季度目标",
  "projectId": 1,
  "priority": "high",
  "dueDate": "2026-12-18",
  "completed": false,
  "completedAt": null,
  "createdAt": "2026-12-17T10:43:57.884Z",
  "updatedAt": "2026-12-17T10:43:57.884Z",
  "project": { "id": 1, "name": "工作", "color": "#4f6ef7" }
}
```

### 校验与业务规则

- 任务标题：字符串，裁剪后 1–100 字；备注：≤1000 字；项目名：裁剪后 1–30 字。
- 优先级：`low` / `medium` / `high`，默认 `medium`；截止日期：真实存在的 `YYYY-MM-DD` 或 `null`。
- 任务必须属于一个已存在的项目；删除项目会级联删除该项目下所有任务。
- 任务列表排序默认未完成在前；`due_asc` 中无截止日期的任务排在未完成任务末尾；已完成任务始终沉底（`status=completed` 时除外）。
- 项目颜色为 `#RRGGBB`，存储时统一转小写。
- 错误码：`VALIDATION_ERROR`(400)、`INVALID_BODY`(400)、`INVALID_JSON`(400)、`PAYLOAD_TOO_LARGE`(413)、`PROJECT_NOT_FOUND` / `TASK_NOT_FOUND` / `NOT_FOUND`(404)、`PROJECT_NAME_TAKEN` / `PROJECT_NOT_EMPTY` / `LAST_PROJECT`(409)、`INTERNAL_ERROR`(500)。

## 数据模型

```sql
projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  color TEXT NOT NULL DEFAULT '#4f6ef7',
  created_at TEXT NOT NULL
)

tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  due_date TEXT,                       -- YYYY-MM-DD（NULL 表示无截止日期）
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)
```

外键约束 `PRAGMA foreign_keys = ON`，并为 `project_id`、`completed`、`due_date` 建立索引。

## 设计取舍与已知边界

- **单用户 / 无登录**：定位为个人或本地团队直接使用的待办系统，未包含账号、权限与多租户；如需公网部署，应在外层增加认证与 HTTPS。
- **`node:sqlite` 为 Node.js 内置实验特性**：本项目使用 `--disable-warning=ExperimentalWarning` 抑制启动警告，接口在 Node 22.x 上稳定可用；如要兼容更早的 Node 版本，可将 `server/db.js` 替换为 `better-sqlite3`（SQL 与调用方式基本一致）。
- **日期是不带时区的 `YYYY-MM-DD`**：逾期 / 今日到期完全按传入的 `today` 做字符串日期比较，不涉及时分秒；前端始终发送浏览器本地日期。
- **筛选状态保存在内存中**：刷新后回到默认「全部 / 全部优先级 / 最新创建」，项目与任务数据持久化在 SQLite。
- **新建任务后自动保证可见**：会重置状态 / 优先级 / 搜索筛选；若在项目视图里把任务建到了另一个项目，会自动切换到目标任务所属项目。
- **只监听 `127.0.0.1`**：默认仅本机可访问；需要局域网访问时显式设置 `HOST=0.0.0.0`。
