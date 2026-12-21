# API 与领域规则

> 适用场景：接口联调、写测试、改字段 / 校验 / 统计口径前的依据。
> 事实源：`server/app.js`、`server/db.js`、`server/domain.js`、`tests/*/api/*.test.js`（v1 基线 `tests/TaskFlow 基础功能/api/api.test.js` + v2 `tests/TaskFlow 新功能需求文档/api/features.test.js`）。更完整的请求 / 响应示例见项目 [README](../../../README.md)。
> 版本口径：本文先列 v1 基线接口，再列 v2 增量接口与领域规则；v2 以当前代码与测试为准（2026-12-21 回填）。

## 1. 接口总览（v1 基线 11 个 + v2 增量）

按「HTTP 方法 + 路径」去重，v1 基线为 **10 个业务接口 + 1 个健康检查接口**。前端只调用业务接口；`GET /api/health` 供启动就绪检查与监控使用（Playwright `webServer.url` 使用它）。

### 1.1 v1 基线接口

| # | 方法 | 路径 | 用途 | 关键说明 |
| ---: | --- | --- | --- | --- |
| 1 | GET | `/api/health` | 健康检查 | 返回 `{ ok, time }` |
| 2 | GET | `/api/projects` | 项目列表 | 每项含 `taskCount`、`activeCount` |
| 3 | POST | `/api/projects` | 新建项目 | `{ name, color? }`；名称 1–30 字、大小写不敏感唯一；成功 `201` |
| 4 | PATCH | `/api/projects/:id` | 编辑项目 | 可改 `name` / `color`，局部更新 |
| 5 | DELETE | `/api/projects/:id` | 删除项目 | 含任务需 `?force=true` 才级联删除；否则 `409 PROJECT_NOT_EMPTY`；最后一个项目 `409 LAST_PROJECT` |
| 6 | GET | `/api/stats` | 统计 | 可选 `projectId`、`today=YYYY-MM-DD`；返回 `total / active / completed / overdue / dueToday / completionRate` |
| 7 | GET | `/api/tasks` | 查询任务 | 支持 `status`、`priority`、`projectId`、`q`、`sort` |
| 8 | POST | `/api/tasks` | 新建任务 | `{ title, projectId, notes?, priority?, dueDate? }`；成功 `201` |
| 9 | PATCH | `/api/tasks/:id` | 局部更新任务 | 含 `completed`；完成写 `completedAt`，取消清空；`dueDate: null` 清日期 |
| 10 | DELETE | `/api/tasks/:id` | 删除任务 | 成功 `204`（无响应体） |
| 11 | POST | `/api/tasks/clear-completed` | 清除已完成 | `{ projectId? }`，返回 `{ deleted }`；不传 `projectId` 表示全局 |

> 静态资源 `/`、`/styles.css`、`/app.js` 及 favicon 属于页面资源，不计入 API。

### 1.2 v2 增量接口

v1 的 `GET/POST/PATCH/DELETE /api/tasks` 在 v2 扩展了字段（截止时间、提醒、重复、子任务）与撤销能力，新增端点如下。

#### 任务、批量与撤销

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/tasks/:id` | 获取单个任务，含子任务、重复规则、提醒字段 |
| `POST` | `/api/tasks` | v2 新增 `dueTime?`、`reminderOffset?`、`recurrence?`、`subtasks?`、`nowLocal?`；返回 `{ task, reminderScheduled }`，`201` |
| `PATCH` | `/api/tasks/:id` | 局部更新任意字段（含 `completed`）；完成时写入 `completedAt`、自动完成子任务并生成重复任务下一期；取消完成会回滚未编辑的自动下一期；返回 `{ task, nextTask, rolledBackTaskIds, reminderScheduled }` |
| `DELETE` | `/api/tasks/:id` | 删除任务，`204`；响应头 `X-Undo-Token` 用于 5 秒撤销（服务端令牌保留 10 分钟） |
| `POST` | `/api/tasks/batch` | 批量操作：`{ action: 'complete'\|'uncomplete'\|'move'\|'priority'\|'dueDate'\|'delete', ids, ... }`；返回 `{ affected, undoToken, message, generatedCount, rolledBackCount }`；单次最多 5000 个任务 |
| `POST` | `/api/tasks/:id/skip` | 跳过未完成重复任务的本次并生成下一期（不记为完成）；返回 `{ skipped, ended, task }` |
| `POST` | `/api/tasks/clear-completed` | 清除已完成任务：`{ projectId? }`；返回 `{ deleted }`，响应头 `X-Undo-Token` |
| `POST` | `/api/undo/:token` | 撤销删除 / 清除 / 批量操作；返回 `{ restored, kind }`；不存在或过期返回 `410 UNDO_EXPIRED` |

#### 导航与统计

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/nav-counts` | 侧边栏徽标计数：`{ today, upcoming, overdue, views: { [viewId]: count } }` |
| `GET` | `/api/stats` | v2 新增 `projectIds`、`dateScope`、`dueType` / `dueFrom` / `dueTo`，用于日期视图与保存视图联动 |

#### 自定义筛选视图

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/views` | 视图列表 |
| `POST` | `/api/views` | 新建视图：`{ name, definition }`；名称 1–20 字且唯一、最多 20 个、至少一个非默认条件；`201` |
| `PATCH` | `/api/views/:id` | 重命名或更新 `definition` |
| `DELETE` | `/api/views/:id` | 删除视图（不影响任务） |

`definition` 规范化结构：`{ projectIds: [], priorities: [], dueType: 'any', dueFrom: null, dueTo: null, status: 'all', sort: 'created_desc' }`。

#### 任务模板

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/templates` | 按最近使用倒序返回模板列表 |
| `POST` | `/api/templates` | 新建模板：`{ name, title?, notes?, projectId, priority?, subtasks? }`；最多 20 个，名称唯一；`201` |
| `PATCH` | `/api/templates/:id` | 编辑模板 |
| `DELETE` | `/api/templates/:id` | 删除模板（不影响已创建任务） |
| `POST` | `/api/templates/:id/touch` | 更新最近使用时间 |

#### 提醒中心

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/reminders` | 返回已触发 / 已读提醒与未读数：`{ reminders, unread }` |
| `POST` | `/api/reminders/poll` | 前端轮询触发到点提醒：`{ now }`；同一提醒只触发一次；超过 24 小时的错过提醒不再补发 |
| `POST` | `/api/reminders/read-all` | 全部标记已读 |
| `POST` | `/api/reminders/:id/read` | 单条标记已读 |
| `POST` | `/api/reminders/:id/snooze` | 稍后提醒：`{ until, now }`；原提醒标记已读并生成新的待触发提醒 |

#### 导出 / 导入 / 备份

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/backup` | 返回全量 JSON 备份：`{ app: 'taskflow', schemaVersion: 2, exportedAt, data }` |
| `GET` | `/api/export/csv` | 返回 `{ filename, csv, count }`；CSV 含 UTF-8 BOM 与公式注入防护 |
| `POST` | `/api/import` | 覆盖恢复：请求体为备份 JSON（可附 `nowLocal`）；校验并在单事务中替换全部数据；失败返回 `INVALID_BACKUP` 且原数据不变 |

## 2. 查询参数约定

### `GET /api/tasks`

| 参数 | 可选值 | 默认 | 说明 |
| --- | --- | --- | --- |
| `status` | `all` / `active` / `completed` | `all` | 状态筛选 |
| `priority` | `low,medium,high` 逗号分隔 | 不筛选 | v2 支持多选 |
| `projectId` | 正整数 | 不筛选 | 项目必须存在，否则 `404` |
| `projectIds` | 逗号分隔正整数 | 不筛选 | v2 多项目筛选，与 `projectId` 互斥 |
| `dateScope` | `today` / `upcoming` / `overdue` | 不筛选 | v2 日期视图范围；`upcoming` 为明天至第 7 天 |
| `dueType` | `any` / `today` / `upcoming` / `overdue` / `none` / `custom` | `any` | v2 截止日期筛选；`custom` 需配合 `dueFrom` / `dueTo` |
| `dueFrom` / `dueTo` | `YYYY-MM-DD` | — | v2 自定义截止范围；`custom` 时至少填写其一，结束日期不得早于开始日期 |
| `today` | `YYYY-MM-DD` | 服务端本地日期 | v2 逾期 / 今日口径；前端始终传浏览器本地日期 |
| `now` | `YYYY-MM-DDTHH:mm` | 服务端本地时间 | v2 分钟级逾期判断（有截止时间时） |
| `q` | ≤100 字 | 不筛选 | 匹配标题、备注或子任务标题；`%`、`_`、`\` 按普通字符处理 |
| `sort` | `created_desc` / `due_asc` / `priority_desc` | `created_desc` | 见下方排序口径 |

排序统一规则：**未完成在前、已完成沉底**，再按各自条件排序。

| 排序值 | 未完成组内规则 | 并列 / 空值处理 |
| --- | --- | --- |
| `created_desc` 最新创建 | `created_at DESC` | `id DESC` |
| `due_asc` 截止日期最近 | `due_date ASC` | 无截止日期排未完成组末尾 |
| `priority_desc` 优先级最高 | 高(3) > 中(2) > 低(1) | 同优先级按 `id DESC`（较新创建在前） |

非法枚举值返回 `400 VALIDATION_ERROR`。

### `GET /api/stats`

- `projectId` / `projectIds`：可选；项目不存在返回 `404 PROJECT_NOT_FOUND`；`projectIds` 为 v2 多项目口径。
- `dateScope`：v2 日期视图范围（`today` / `upcoming` / `overdue`）；`dueType` / `dueFrom` / `dueTo` 与列表口径一致。
- `today`：可选，`YYYY-MM-DD`；**前端始终传浏览器本地日期**。不传时使用服务器本地日期。`overdue` 只统计未完成且截止时间早于当前时间（无时间任务按到期日 23:59）；`dueToday` 只统计未完成且 `due_date = today`；已完成任务即使过期也不计入逾期。
- `now`：v2 可选，`YYYY-MM-DDTHH:mm`；有截止时间时用于分钟级逾期判断。
- `completionRate = total === 0 ? 0 : Math.round(completed / total * 100)`。

## 3. 校验与领域规则

| 对象 | 字段 | 规则 |
| --- | --- | --- |
| 项目 | `name` | 字符串，裁剪后 1–30 字；`COLLATE NOCASE` 唯一，重名 `409 PROJECT_NAME_TAKEN` |
| 项目 | `color` | `#RRGGBB`，存储统一小写；创建默认 `#4f6ef7` |
| 任务 | `title` | 字符串，裁剪后 1–100 字；空 / 超长返回字段错误 |
| 任务 | `notes` | 字符串，可为空，裁剪后 ≤1000 字；PATCH 时 `null` 视为 `''` |
| 任务 | `projectId` | 必填且项目必须存在 |
| 任务 | `priority` | `low` / `medium` / `high`，默认 `medium` |
| 任务 | `dueDate` | 真实存在的 `YYYY-MM-DD` 或 `null` / 空串（视为清除）；如 `2026-02-30` 非法 |
| 任务 | `completed` | 必须是布尔值；PATCH 时 `completed: true` 写入 / 保留 `completedAt`，`false` 清空为 `null` |
| 项目删除 | `force` | 查询参数 `force=true` 或 `force=1` 时级联删除项目内任务；否则有任务即 `409` 并返回 `taskCount` |
| 项目删除 | 最后一个项目 | 项目总数 ≤1 时返回 `409 LAST_PROJECT` |
| 通用 | 请求体 | 必须是 JSON 对象；数组等返回 `400 INVALID_BODY`；非法 JSON 返回 `400 INVALID_JSON`；超过 100KB 返回 `413 PAYLOAD_TOO_LARGE` |

补充：

- 未知字段被忽略，不报错；PATCH 空对象时任务业务字段不变，但 `updatedAt` 会刷新为当前时间。
- 路径 ID 非正整数按不存在处理（`404`），而不是 `400`。
- 项目被删除时，任务通过外键 `ON DELETE CASCADE` 一起删除。
- 清除已完成接口的 `projectId` 若不存在返回 `404`。

### 3.1 v2 字段与规则

| 对象 | 字段 | 规则 |
| --- | --- | --- |
| 任务 | `dueTime` | `HH:mm`；只有设置 `dueDate` 时才允许；清除日期时一起失效 |
| 任务 | `reminderOffset` | 整数 0–10080 分钟；必须同时有 `dueDate`；全天任务以到期日 09:00 为基准；提醒时间已过则不排期 |
| 任务 | `recurrence` | `{ type: 'daily' }`、`{ type: 'weekly', weekdays: [1–7] }`、`{ type: 'monthly', day: 1–31 }` 或 `{ type: 'monthly', lastDay: true }`；可带 `endDate`，不得早于截止日期；重复任务必须有截止日期 |
| 任务 | `subtasks` | 最多 30 项；标题 1–100 字；可传字符串数组或 `{ id?, title, completed? }`；完成父任务时自动完成全部子任务；全部子任务完成不会自动完成父任务 |
| 重复任务 | 生成规则 | 基准日 = `max(当前期截止日期, 完成时本地日期)`，取严格晚于基准日的最近一次；不补生成中间遗漏期次；每月保留原始日期锚点，小月取月末 |
| 重复任务 | 跳过 / 回滚 | `skip` 生成下一期但不记为完成；取消完成时回滚尚未编辑的自动下一期 |
| 自定义视图 | `name` | 1–20 字，大小写不敏感唯一；最多 20 个 |
| 自定义视图 | `definition` | 至少一个非默认条件；结构见 1.2；非法枚举返回 `400` |
| 任务模板 | `name` / `title` | 名称 1–30 字且唯一，最多 20 个；`title` 为空时回落到名称，≤100 字 |
| 任务模板 | `subtasks` | 最多 30 项，每项 1–100 字；模板不保存日期、时间、提醒、重复规则 |
| 批量操作 | `action` / `ids` | `action` 必须是 `complete` / `uncomplete` / `move` / `priority` / `dueDate` / `delete`；`ids` 去重后 1–5000 个 |
| 撤销 | `token` | 删除 / 清除 / 批量操作返回 `undoToken`（响应头或响应体）；服务端保留 10 分钟；过期或不存在返回 `410 UNDO_EXPIRED` |
| 导入 | 备份 | 请求体 ≤5 MB；`schemaVersion` 必须为 1–2；在单事务中替换全部数据，失败整体回滚；高于当前版本返回 `INVALID_BACKUP` |
| 项目删除 | 模板 | 引用被删除项目的模板自动改挂到剩余的第一个项目；任务、子任务、提醒级联删除 |
| 导航计数 | `nav-counts` | `today` / `upcoming` / `overdue` 只统计未完成；`views` 按保存视图定义统计未完成数 |

## 4. 统一错误格式

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请输入任务标题",
    "fields": { "title": "请输入任务标题" }
  }
}
```

| HTTP | `code` | 触发场景 |
| ---: | --- | --- |
| 400 | `VALIDATION_ERROR` | 字段 / 查询参数不合法；`message` 为第一条字段错误，`fields` 给出全部字段 |
| 400 | `INVALID_BODY` | 请求体不是对象（如数组） |
| 400 | `INVALID_JSON` | JSON 解析失败 |
| 404 | `PROJECT_NOT_FOUND` / `TASK_NOT_FOUND` / `NOT_FOUND` | 资源或接口不存在 |
| 409 | `PROJECT_NAME_TAKEN` | 项目重名（含大小写不敏感），带 `fields.name` |
| 409 | `PROJECT_NOT_EMPTY` | 项目下仍有任务且未带 `force=true`，带 `taskCount` |
| 409 | `LAST_PROJECT` | 试图删除最后一个项目 |
| 409 | `VIEW_NAME_TAKEN` | 视图重名（含大小写不敏感） |
| 404 | `VIEW_NOT_FOUND` | 视图不存在 |
| 409 | `TEMPLATE_NAME_TAKEN` | 模板重名 |
| 404 | `TEMPLATE_NOT_FOUND` | 模板不存在 |
| 404 | `REMINDER_NOT_FOUND` | 提醒不存在 |
| 410 | `UNDO_EXPIRED` | 撤销令牌不存在或已超过 10 分钟 |
| 400 | `INVALID_BACKUP` | 导入备份格式、版本或大小不合法（业务上限 5 MB） |
| 413 | `PAYLOAD_TOO_LARGE` | 普通接口请求体超过 100KB；导入接口超过 6MB |
| 500 | `INTERNAL_ERROR` | 未预期异常；服务端记录日志，响应不暴露堆栈 |

前端 `ApiError` 统一读取 `error.message`、`error.code`、`error.fields`；网络失败（fetch 抛错）映射为 `NETWORK_ERROR`，文案提示检查服务是否启动。

## 5. 数据模型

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
  due_date TEXT,                       -- YYYY-MM-DD 或 NULL
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)
```

v2 在 `tasks` 上新增：`due_time`、`recurrence_json`、`series_id`、`generated_from_id`、`reminder_offset`、`pristine`；新增 5 张表：

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `subtasks` | `task_id`、`title`、`completed`、`position` | 子任务；随任务级联删除 |
| `reminders` | `task_id`、`scheduled_for`、`kind`、`status`、`missed` | 提醒；`status` 为 `pending` / `fired` / `read` / `cancelled` |
| `saved_views` | `name`、`definition` | 自定义筛选视图；定义以 JSON 存储 |
| `templates` | `name`、`title`、`notes`、`project_id`、`priority`、`subtasks_json`、`last_used_at` | 任务模板 |
| `undo_operations` | `token`、`kind`、`payload`、`created_at` | 撤销快照；令牌保留 10 分钟 |

- 外键：`PRAGMA foreign_keys = ON`；删除任务级联子任务与提醒；删除项目级联任务、子任务、提醒，并改挂模板。
- 索引：`project_id`、`completed`、`due_date`，以及 v2 的提醒 / 子任务 / 视图索引。
- 首次空库写入默认项目：工作 `#4f6ef7`、个人 `#10b981`、学习 `#f59e0b`（ID 1/2/3；E2E 的 `resetData` 依赖这三个默认项目）。
- 数据库文件默认 `data/todo.db`（WAL，关闭后无残留 WAL 文件）；测试使用 `:memory:`。
- v2 启动时由 `openDatabase()` 检查 `tasks` 列并自动补齐缺失字段、创建新表与索引，`PRAGMA user_version = 2`。

## 6. 常用调试命令

```bash
# 健康检查
curl -s http://127.0.0.1:3000/api/health

# 新建任务
curl -s -X POST http://127.0.0.1:3000/api/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title":"撰写季度复盘报告","projectId":1,"priority":"high","dueDate":"2026-12-18"}'

# 带筛选与排序的查询
curl -s 'http://127.0.0.1:3000/api/tasks?status=active&priority=high&sort=due_asc'

# 统计（指定项目与日期）
curl -s 'http://127.0.0.1:3000/api/stats?projectId=1&today=2026-12-17'

# 清除项目 1 的已完成任务
curl -s -X POST http://127.0.0.1:3000/api/tasks/clear-completed \
  -H 'Content-Type: application/json' -d '{"projectId":1}'

# v2：批量完成
curl -s -X POST http://127.0.0.1:3000/api/tasks/batch \
  -H 'Content-Type: application/json' -d '{"action":"complete","ids":[1,2,3]}'

# v2：保存筛选视图
curl -s -X POST http://127.0.0.1:3000/api/views \
  -H 'Content-Type: application/json' \
  -d '{"name":"高优先级","definition":{"priorities":["high"],"dueType":"any","status":"active"}}'

# v2：轮询提醒
curl -s -X POST http://127.0.0.1:3000/api/reminders/poll \
  -H 'Content-Type: application/json' -d '{"now":"2026-12-21T09:00"}'

# v2：下载备份
curl -s http://127.0.0.1:3000/api/backup -o backup.json
```

## 7. 验证与关联

- API 自动化：`tests/*/api/*.test.js`（18 个用例 = 基线 9 个 + v2 新功能 9 个，见 [用例目录](../02-testing/test-case-catalog.md) 与 [tests/README.md](../../../tests/README.md)）。
- 端到端验证：`tests/*/e2e/`（30 个用例 = 基线 18 个 + v2 新功能 12 个）。
- 接口变更检查清单：更新 `server/app.js` → 更新对应的 `tests/<需求标题>/api/*.test.js` → 更新本文件 → 必要时更新 E2E 与 README。
