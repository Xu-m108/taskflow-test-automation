# TaskFlow · 待办事项管理系统 v2.0

一个可直接运行的全栈待办事项管理系统：**REST API + SQLite 持久化 + 响应式 Web 界面 + Playwright E2E 测试**。  
v2.0 在 v1 的任务 / 项目 / 统计基础上，围绕「每日执行闭环」新增了 10 项能力：智能日期视图、重复任务、子任务清单、截止时间与提醒、自然语言快速录入、自定义筛选视图、批量操作与撤销、日历视图、任务模板、导出导入与备份。

系统位于独立目录 `todo-system/`，不会影响工作区里原有的本地待办清单 `index.html` 与 `待办清单.app`。

## 功能一览

### 计划与执行

- **智能日期视图**：侧边栏「计划」分组提供「今天 / 即将到来（明天至第 7 天）/ 已逾期 / 日历」，带未完成计数；日期视图下保留状态 Tab、优先级筛选、排序、搜索和实时统计。
- **任务管理**：新建、编辑、删除、标记完成 / 取消完成；标题（≤100 字）、备注（≤1000 字）、所属项目、优先级（高 / 中 / 低）、截止日期、截止时间、提醒、重复规则、子任务。
- **子任务清单**：任务弹窗内维护检查清单（每任务最多 30 项，每项 1–100 字）；任务行展示「清单 2/5」进度，可点击徽标在列表内展开并直接勾选；全部子任务完成不会自动完成父任务，完成父任务时若有未完成子任务会二次确认并一起完成；搜索可命中子任务标题。
- **重复任务**：支持每天、每周（可多选周一至周日）、每月（按 1–31 号或每月最后一天），可设置结束日期；完成当前期后在同一事务中生成下一期，继承标题 / 备注 / 项目 / 优先级 / 截止时间 / 提醒 / 子任务模板并重置勾选状态；支持「跳过本次」「删除本次并结束重复」；取消完成会回滚尚未编辑的下一期。
- **截止时间与提醒**：截止时间精确到分钟；每个任务一条提醒，可选准时、提前 10/30 分钟、提前 1 小时 / 1 天或自定义（1–10080 分钟）；全天任务以到期日 09:00 为基准。顶栏铃铛为提醒中心，支持未读数、全部已读、完成、稍后提醒（10 分钟 / 1 小时 / 明天 09:00）。页面打开时每 30 秒轮询并在页面重新可见时立即检查，同一提醒只触发一次；重新打开页面时补发最近 24 小时内错过的提醒。

### 录入与整理

- **自然语言快速添加**：任务面板顶部常驻输入框，实时解析并预览 chips，支持日期（今天 / 明天 / 后天、周X / 星期X、下周X、M月D日 / M月D号、YYYY-MM-DD）、时间（HH:mm、上午 / 下午 / 晚上 / 中午 + H点、半）、`#项目`、`!高/中/低`、`提前N分钟/小时/天提醒` 等；未知项目阻止提交；IME 组合输入期间不提交；创建后可撤销。
  - 示例：`明天下午3点前 提交周报 #工作 !高`、`今天23:59 健身 #个人 提前30分钟提醒`、`买牛奶`。
  - V1 不在快速添加中解析重复规则，「每周一整理周报」会完整保留为标题，重复任务需在完整新建弹窗中设置。
- **自定义筛选视图**：在「所有任务 / 保存视图」中打开筛选面板，可按项目多选、优先级多选、截止日期（今天 / 即将到来 / 已逾期 / 无截止日期 / 自定义范围）筛选并保存为视图（名称 1–20 字，最多 20 个）；侧边栏「我的视图」展示未完成计数；支持临时修改（「已修改 / 还原」）、更新为当前筛选、重命名、删除；当前保存视图 ID 写入 URL，刷新后保持。
- **批量操作与撤销**：列表「批量管理」进入批量模式，支持全选当前筛选结果、标记完成 / 未完成、移动到项目、修改优先级、设置 / 清除截止日期、删除。单任务删除、批量删除不再弹确认框，直接执行并提供 5 秒撤销 Toast；「清除已完成」保留二次确认并提供 5 秒撤销；项目删除保留确认且不提供撤销。批量操作在事务中执行，可撤销恢复字段、子任务、重复关系与提醒。
- **我的项目**：默认项目「工作 / 个人 / 学习」；支持新建（8 种颜色）、重命名、换色、删除；删除含任务的项目会二次确认并级联删除任务；至少保留一个项目；删除项目时，引用该项目的任务模板会自动改挂到剩余的第一个项目。
- **搜索 / 排序 / 统计**：按标题、备注或子任务搜索；按状态、优先级、项目、保存视图筛选；排序支持「最新创建 / 截止日期最近 / 优先级最高」；统计面板展示全部任务、进行中（含今日到期数）、已完成与完成率、已逾期，随当前视图范围联动。
- **日历视图**：桌面端月视图（周一起始），每格最多 3 条任务 chip，超出显示「+N 更多」并弹出当天全部任务；可切换月份 / 回到今天、按项目筛选、显示 / 隐藏已完成；点击空白格或「+」新建时预填日期；未排期任务面板支持拖到日期格排期；未完成且非重复的任务 chip 可拖拽改期（保留时间并重算提醒），支持撤销；移动端（≤960px）自动切换为按日期的日程列表。

### 效率与数据

- **任务模板**：通过「新建任务」旁的下拉菜单进入「从模板新建 / 管理模板」；模板保存名称、任务标题、备注、项目、优先级、子任务清单（最多 20 个模板，每模板最多 30 个子任务），不保存日期 / 时间 / 提醒 / 重复规则；模板选择器支持名称搜索与最近使用排序；应用后打开新建任务弹窗并预填、子任务全部未勾选；编辑 / 删除模板不影响已创建任务。
- **导出、导入与备份**：顶栏「更多 → 数据与备份」可下载全量 JSON 备份（`taskflow-backup-YYYYMMDD-HHmm.json`）与任务 CSV（UTF-8 BOM，`taskflow-tasks-YYYYMMDD-HHmm.csv`）；CSV 对 `=`、`+`、`-`、`@` 开头的单元格加单引号防止公式注入。导入采用「覆盖恢复」，需勾选确认；在单个事务中校验并替换全部数据，失败时整体回滚、原数据不变；支持旧版 `schemaVersion` 备份自动迁移，拒绝高于当前版本的备份；恢复后重新排期未来提醒。
- **可靠体验**：表单前端 + 后端双重校验；接口失败有错误提示、重试与降级处理；操作结果以 Toast 反馈；保留 v1 的移动端抽屉、原生 `<dialog>` 焦点管理、`aria-live`、`prefers-reduced-motion` 等可访问性基础。
- **安全性**：SQL 全部参数化（排序字段走白名单）、LIKE 通配符转义、所有用户输入用 `textContent` 渲染防 XSS、请求体普通接口限制 100KB、导入接口单独放宽并额外校验 ≤5MB、CSV 注入防护。

## 工程知识库

系统设计、API（v1 基线 + v2 增量）、E2E 测试手册、页面定位策略、ADR、复盘与验证归档见：

- **[TaskFlow 工程知识库](docs/knowledge-base/README.md)**：系统设计、API 与领域规则、E2E 手册、定位策略、ADR、模板、复盘与验证归档。
- **[测试点清单（独立目录）](test-points/README.md)**：v1 的 68 个测试点 + v2 的 67 个测试点，按模块 / 需求拆分，作为测试设计资产保留。
- **[tests 目录](tests/README.md)**：按需求标题分目录、API 与 E2E 分离；当前含 `TaskFlow 基础功能/`（基线）与 `TaskFlow 新功能需求文档/`（case JSON + 可执行测试）。
- **[Xmind 测试用例（按需求标题分目录）](test-cases/README.md)**：每个需求在 `tests/<需求标题>/`、`test-points/<需求标题>/`、`test-cases/<需求标题>/` 下分别保存可执行测试与 case JSON、测试点、Xmind 产物；配套 Skills 为 `test-code-generator`（生成/校验 tests 内容）与 `test-case-xmind`（读取 tests JSON 生成 Xmind）。当前示例 Xmind 位于 `test-cases/TaskFlow 新功能需求文档/exports/TaskFlow 新功能需求文档-测试用例.xmind`。

> 说明：`docs/knowledge-base` 已回填 v2 的接口、查询参数、数据模型、用例目录与验证归档（2026-12-21）；`test-points` 同时保留 v1 的 68 个与 v2 的 67 个测试点。v2 的新字段、新接口与新交互口径以本文档、`server/`、`public/` 和 `tests/` 为准。例如单任务删除已由「二次确认」调整为「直接删除 + 5 秒撤销」。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 运行时 | Node.js ≥ 22.5（使用内置 `node:sqlite`，开发与验证环境为 v22.22.1） |
| 后端 | Express 5 + 内置 `http`，REST JSON API |
| 数据库 | SQLite（`node:sqlite` 同步 API，文件默认 `data/todo.db`，测试使用 `:memory:`；启动时自动执行兼容迁移） |
| 前端 | 原生 HTML + CSS + JavaScript（无构建步骤、无框架、无外部资源） |
| E2E 测试 | Playwright Test（使用本机 Google Chrome，`channel: 'chrome'`） |
| API 测试 | Node.js 内置 `node:test` + `fetch` |

## 快速开始

```bash
cd todo-system
npm install
npm start
```

打开 <http://127.0.0.1:3000>。首次启动会自动创建 `data/todo.db` 并写入三个默认项目；再次启动数据仍在。旧版数据库文件会在启动时自动补齐 v2 新增字段与表。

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
npm run test:api    # 仅 API 测试（18 个用例：9 个 v1 回归 + 9 个 v2 功能）
npm run test:e2e    # 仅 E2E 测试（30 个用例：18 个 v1 回归（删除用例已按 v2 调整）+ 12 个 v2 功能）

# 运行某个需求下的全部 E2E（关键字模糊匹配需求目录名，需唯一命中）
npm run test:e2e:req -- "新功能"
npm run test:e2e:req -- "TaskFlow 基础功能"
# 等价的原生命令（含空格路径需加引号）
npx playwright test "tests/TaskFlow 新功能需求文档/e2e"

# 运行单条用例：按用例名或「文件:行号」；额外参数透传给 Playwright
npm run test:e2e:case -- "提醒中心"
npm run test:e2e:case -- "tests/TaskFlow 新功能需求文档/e2e/advanced.spec.js:25"
npm run test:e2e:case -- "提醒中心" --headed
npx playwright test -g "提醒中心"
npx playwright test --list                    # 列出全部用例及行号

E2E_SLOW_MO=250 npx playwright test --headed --workers=1  # 有头慢速演示
npm run test:e2e:ui # Playwright UI 模式，便于调试
npm run test:e2e:report # 查看最近一次 HTML 报告
```

> 调试速查与失败排查见 [E2E 测试手册](docs/knowledge-base/02-testing/e2e-playbook.md#6-命令速查)；`test:e2e:req` / `test:e2e:case` 由 `scripts/e2e-run.mjs` 实现。

最近一次完整运行结果：

- API 测试：**18 passed**（`tests/TaskFlow 基础功能/api/api.test.js` + `tests/TaskFlow 新功能需求文档/api/features.test.js`）
- E2E 测试：**30 passed**（约 47s，1 worker）

### 测试说明

- Playwright 的 `webServer` 会自动启动真实服务：`PORT=4173 DB_PATH=:memory:`，每次运行都是全新数据库，不会污染本机数据。
- 用例串行执行（`workers: 1`），每个用例开始前通过共享 `tests/support/helpers.js` 的 `resetData()` 调用真实 API 清理任务、视图、模板、自定义项目并恢复默认项目。
- 测试按需求标题分目录、API 与 E2E 分离（详见 `tests/README.md`）：
  - 基线：`tests/TaskFlow 基础功能/api/api.test.js`（9 个）+ `tests/TaskFlow 基础功能/e2e/{tasks,filters,projects,ui}.spec.js`（18 个）。
  - 新需求：`tests/TaskFlow 新功能需求文档/api/features.test.js`（9 个）+ `e2e/{planning,efficiency,advanced}.spec.js`（12 个）；对应 case JSON 位于同目录 `api/cases.json`（37 条 API）与 `e2e/cases.json`（53 条 E2E）。
  - `playwright.config.js`：`testDir: './tests'`、`testMatch: '**/*.spec.js'`；`package.json` 的 `test:api` 为 `node --test tests/*/api/*.test.js`。

## 项目结构

```text
todo-system/
├── server/
│   ├── index.js          # 进程入口：读取环境变量、打开数据库、监听端口、优雅退出
│   ├── app.js            # createApp({ db, publicDir })：REST 路由、校验、事务与错误处理
│   ├── db.js             # openDatabase()：建表、兼容迁移、默认项目种子数据
│   └── domain.js         # 日期 / 时间 / 提醒 / 重复规则等纯领域函数
├── public/
│   ├── index.html        # 单页界面与全部原生 <dialog> / 提醒面板
│   ├── styles.css        # 桌面与移动端响应式样式
│   └── app.js            # 状态管理、API 封装、渲染、快速添加解析、日历拖拽、提醒轮询、事件委托
├── tests/                # 按需求标题分目录，API/E2E 分离（见 tests/README.md）
│   ├── TaskFlow 基础功能/             # 既有基线测试（9 API + 18 E2E）
│   │   ├── api/api.test.js
│   │   └── e2e/{tasks,filters,projects,ui}.spec.js
│   ├── TaskFlow 新功能需求文档/       # v2 需求测试（9 API + 12 E2E）
│   │   ├── meta.json
│   │   ├── api/{cases.json, features.test.js}
│   │   ├── e2e/{cases.json, planning.spec.js, efficiency.spec.js, advanced.spec.js}
│   │   └── README.md
│   └── support/helpers.js             # 共享 helpers（resetData/openApp/taskRow 等）
├── test-points/          # 测试点（v1 基线模块 + TaskFlow 新功能需求文档/）
├── test-cases/           # Xmind 产物（按需求标题分目录）
├── docs/                 # 知识库与截图
├── playwright.config.js
├── package.json
└── README.md
```

## API 说明

所有接口以 `/api` 为前缀，请求 / 响应均为 JSON（`DELETE /api/tasks/:id` 返回 `204`）。普通接口请求体上限 100KB，`POST /api/import` 单独放宽至 6MB 并在业务校验中限制 5MB。错误统一格式：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请输入任务标题",
    "fields": { "title": "请输入任务标题" }
  }
}
```

### 任务、批量与撤销

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/tasks` | 查询任务。支持 `status=all\|active\|completed`、`priority=high,medium`、`projectId`、`projectIds=1,2`、`dateScope=today\|upcoming\|overdue`、`dueType=any\|today\|upcoming\|overdue\|none\|custom` + `dueFrom` / `dueTo`、`today`、`now`（本地 `YYYY-MM-DDTHH:mm`）、`q`（标题 / 备注 / 子任务）、`sort=created_desc\|due_asc\|priority_desc` |
| `GET` | `/api/tasks/:id` | 获取单个任务（含子任务、重复、提醒字段） |
| `POST` | `/api/tasks` | 新建任务：`{ title, projectId, notes?, priority?, dueDate?, dueTime?, recurrence?, reminderOffset?, subtasks?, nowLocal? }`；返回 `{ task, reminderScheduled }`，`201` |
| `PATCH` | `/api/tasks/:id` | 局部更新任意字段（含 `completed`）；完成时写入 `completedAt`、自动完成全部子任务并生成重复任务下一期；取消完成会回滚未编辑的自动下一期；返回 `{ task, nextTask, rolledBackTaskIds, reminderScheduled }` |
| `DELETE` | `/api/tasks/:id` | 删除任务，返回 `204`，响应头 `X-Undo-Token` 用于撤销 |
| `POST` | `/api/tasks/batch` | 批量操作：`{ action: 'complete'\|'uncomplete'\|'move'\|'priority'\|'dueDate'\|'delete', ids, ... }`；返回 `{ affected, undoToken, message, generatedCount, rolledBackCount }` |
| `POST` | `/api/tasks/:id/skip` | 跳过未完成重复任务的本次，生成下一期（不记为完成）；返回 `{ skipped, ended, task }` |
| `POST` | `/api/tasks/clear-completed` | 清除已完成任务：`{ projectId? }`；返回 `{ deleted }`，响应头 `X-Undo-Token` 用于撤销 |
| `POST` | `/api/undo/:token` | 撤销删除 / 清除 / 批量操作；返回 `{ restored, kind }`；不存在或过期返回 `410 UNDO_EXPIRED` |

任务响应示例：

```json
{
  "id": 1,
  "title": "撰写季度复盘报告",
  "notes": "整理 Q4 数据与下季度目标",
  "projectId": 1,
  "priority": "high",
  "dueDate": "2026-12-18",
  "dueTime": "15:00",
  "completed": false,
  "completedAt": null,
  "recurrence": { "type": "weekly", "weekdays": [1, 3, 5], "endDate": null },
  "seriesId": "…",
  "generatedFromId": null,
  "reminderOffset": 10,
  "createdAt": "2026-12-17T10:43:57.884Z",
  "updatedAt": "2026-12-17T10:43:57.884Z",
  "project": { "id": 1, "name": "工作", "color": "#4f6ef7" },
  "subtasks": [{ "id": 1, "taskId": 1, "title": "整理数据", "completed": false, "position": 0 }]
}
```

### 项目、统计与导航

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/projects` | 项目列表，含 `taskCount`、`activeCount` |
| `POST` | `/api/projects` | 新建项目：`{ name, color? }`；名称 1–30 字、大小写不敏感唯一；`201` |
| `PATCH` | `/api/projects/:id` | 修改项目 `name` / `color` |
| `DELETE` | `/api/projects/:id?force=true` | 删除项目；含任务且未带 `force=true` 返回 `409 PROJECT_NOT_EMPTY`；最后一个项目返回 `409 LAST_PROJECT`；引用该项目的模板自动改挂到剩余第一个项目 |
| `GET` | `/api/stats` | 统计：`total / active / completed / overdue / dueToday / completionRate`；支持 `today`、`now`、`projectId`、`projectIds`、`dateScope`、`dueType / dueFrom / dueTo` |
| `GET` | `/api/nav-counts` | 侧边栏徽标计数：`{ today, upcoming, overdue, views: { [viewId]: count } }` |

### 自定义筛选视图

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/views` | 视图列表 |
| `POST` | `/api/views` | 新建视图：`{ name, definition }`；名称 1–20 字且唯一、最多 20 个、至少一个非默认条件；`201` |
| `PATCH` | `/api/views/:id` | 重命名或更新 `definition` |
| `DELETE` | `/api/views/:id` | 删除视图（不影响任务） |

`definition` 规范化结构：`{ projectIds: [], priorities: [], dueType: 'any', dueFrom: null, dueTo: null, status: 'all', sort: 'created_desc' }`。

### 任务模板

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/templates` | 按最近使用倒序返回模板列表 |
| `POST` | `/api/templates` | 新建模板：`{ name, title?, notes?, projectId, priority?, subtasks? }`；最多 20 个，名称唯一；`201` |
| `PATCH` | `/api/templates/:id` | 编辑模板 |
| `DELETE` | `/api/templates/:id` | 删除模板（不影响已创建任务） |
| `POST` | `/api/templates/:id/touch` | 更新最近使用时间 |

### 提醒中心

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/reminders` | 返回已触发 / 已读提醒与未读数：`{ reminders, unread }` |
| `POST` | `/api/reminders/poll` | 前端轮询触发到点提醒：`{ now }`；同一提醒只触发一次；超过 24 小时的错过提醒不再补发；返回 `{ reminders, unread }` |
| `POST` | `/api/reminders/read-all` | 全部标记已读 |
| `POST` | `/api/reminders/:id/read` | 单条标记已读 |
| `POST` | `/api/reminders/:id/snooze` | 稍后提醒：`{ until, now }`；原提醒标记已读并生成新的待触发提醒 |

### 导出 / 导入

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/backup` | 返回全量 JSON 备份（`app: "taskflow"`, `schemaVersion: 2`, `exportedAt`, `data`） |
| `GET` | `/api/export/csv` | 返回 `{ filename, csv, count }`；CSV 含 UTF-8 BOM 与公式注入防护 |
| `POST` | `/api/import` | 覆盖恢复：请求体为备份 JSON（可附 `nowLocal`）；校验并在单事务中替换全部数据；失败返回 `INVALID_BACKUP` 且原数据不变 |

## 数据模型与兼容迁移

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
  due_time TEXT,                       -- HH:mm（可选，仅在有截止日期时有效）
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
  completed_at TEXT,
  recurrence_json TEXT,                -- 规范化重复规则 JSON
  series_id TEXT,                      -- 重复系列标识
  generated_from_id INTEGER,           -- 由哪一期自动生成
  reminder_offset INTEGER,             -- 提前分钟数，NULL 表示未开启提醒
  pristine INTEGER NOT NULL DEFAULT 0, -- 自动生成且尚未被编辑的下一期标记（内部字段）
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)

subtasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)

reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  scheduled_for TEXT NOT NULL,         -- 本地时间 YYYY-MM-DDTHH:mm
  kind TEXT NOT NULL DEFAULT 'base' CHECK (kind IN ('base','snooze')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','fired','read','cancelled')),
  missed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, fired_at TEXT, read_at TEXT
)

saved_views (id, name UNIQUE, definition JSON, created_at, updated_at)
templates (id, name UNIQUE, title, notes, project_id, priority, subtasks_json, created_at, updated_at, last_used_at)
undo_operations (token PRIMARY KEY, kind, payload JSON, created_at)
```

- 外键约束 `PRAGMA foreign_keys = ON`；删除任务会级联子任务与提醒；删除项目会级联任务、子任务与提醒，并改挂模板。
- `openDatabase()` 启动时检查 `tasks` 列并自动补齐缺失字段，同时创建 v2 表与索引，`PRAGMA user_version = 2`。
- 旧版 `schemaVersion = 1` 的备份（缺少新字段）导入时按默认值兼容迁移。

## 核心规则与设计取舍

- **日期与时间口径**：所有 `YYYY-MM-DD` / `HH:mm` 均按浏览器本地时区解释；「今天 / 现在」由前端传入，统计、逾期、日期视图、提醒使用同一口径。逾期定义为未完成且：截止日期早于今天；或设置截止时间且本地截止时间早于当前时间。无时间任务在到期日当天 23:59 前不算逾期；已完成任务永不计逾期。
- **重复任务日期算法**：基准日 = `max(当前期截止日期, 完成时本地日期)`，取严格晚于基准日的最近一个符合重复规则的日期，不补生成中间遗漏期次。每月按日期设置保留原始日期锚点（31 号在小月自动取当月最后一天，之后月份回到 31 号）。各期是独立任务，字段修改仅影响当前期，后续期由当前期完成时复制生成。
- **提醒基准**：有具体时间以 `dueDate + dueTime` 为基准；全天任务以到期日 09:00 为基准。保存时若提醒时间已过，不排期并在表单提示；编辑与提醒无关的字段不会清除待触发提醒 / 稍后提醒。
- **提醒投递边界**：浏览器通知与轮询依赖 TaskFlow 页面处于打开状态；关闭浏览器后不会推送，这是 v2 的明确边界（系统级推送需 PWA / 服务端通道，另行立项）。
- **撤销**：界面提供 5 秒撤销 Toast，仅最近一次可撤销操作有效；服务端令牌保留 10 分钟以容忍网络延迟，过期返回 `410`。项目删除无撤销。
- **导入模式**：V1 仅支持本应用 JSON 备份的覆盖恢复，不支持合并导入。
- **单用户 / 无登录**：定位为个人或本地团队直接使用的待办系统，未包含账号、权限与多租户；如需公网部署，应在外层增加认证与 HTTPS。
- **筛选与导航状态**：当前保存视图 ID 写入 URL，刷新后保持；搜索关键词与临时筛选不写入视图定义、不持久化。其他普通视图刷新后回到「所有任务」。
- **`node:sqlite` 为 Node.js 内置实验特性**：启动脚本使用 `--disable-warning=ExperimentalWarning` 抑制警告；如要兼容更早 Node 版本，可替换为 `better-sqlite3`（SQL 基本一致）。
- **只监听 `127.0.0.1`**：默认仅本机可访问；需要局域网访问时显式设置 `HOST=0.0.0.0`。
