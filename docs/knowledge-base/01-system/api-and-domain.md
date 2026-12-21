# API 与领域规则

> 适用场景：接口联调、写测试、改字段 / 校验 / 统计口径前的依据。
> 事实源：`server/app.js`、`server/db.js`、`tests/*/api/*.test.js`（v1 基线 `tests/TaskFlow 基础功能/api/api.test.js` + v2 `tests/TaskFlow 新功能需求文档/api/features.test.js`）。更完整的请求 / 响应示例见项目 [README](../../../README.md)。

## 1. 接口总览（共 11 个）

按「HTTP 方法 + 路径」去重：**10 个业务接口 + 1 个健康检查接口**。前端只调用 10 个业务接口；`GET /api/health` 供启动就绪检查与监控使用（Playwright `webServer.url` 使用它）。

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

## 2. 查询参数约定

### `GET /api/tasks`

| 参数 | 可选值 | 默认 | 说明 |
| --- | --- | --- | --- |
| `status` | `all` / `active` / `completed` | `all` | 状态筛选 |
| `priority` | `low` / `medium` / `high` | 不筛选 | 优先级筛选 |
| `projectId` | 正整数 | 不筛选 | 项目必须存在，否则 `404` |
| `q` | ≤100 字 | 不筛选 | 匹配标题或备注；`%`、`_`、`\` 按普通字符处理 |
| `sort` | `created_desc` / `due_asc` / `priority_desc` | `created_desc` | 见下方排序口径 |

排序统一规则：**未完成在前、已完成沉底**，再按各自条件排序。

| 排序值 | 未完成组内规则 | 并列 / 空值处理 |
| --- | --- | --- |
| `created_desc` 最新创建 | `created_at DESC` | `id DESC` |
| `due_asc` 截止日期最近 | `due_date ASC` | 无截止日期排未完成组末尾 |
| `priority_desc` 优先级最高 | 高(3) > 中(2) > 低(1) | 同优先级按 `id DESC`（较新创建在前） |

非法枚举值返回 `400 VALIDATION_ERROR`。

### `GET /api/stats`

- `projectId`：可选；项目不存在返回 `404 PROJECT_NOT_FOUND`。
- `today`：可选，`YYYY-MM-DD`；**前端始终传浏览器本地日期**。不传时使用服务器本地日期。`overdue` 只统计未完成且 `due_date < today`；`dueToday` 只统计未完成且 `due_date = today`；已完成任务即使过期也不计入逾期。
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
| 413 | `PAYLOAD_TOO_LARGE` | 请求体超过 100KB |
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

- 外键：`PRAGMA foreign_keys = ON`。
- 索引：`project_id`、`completed`、`due_date`。
- 首次空库写入默认项目：工作 `#4f6ef7`、个人 `#10b981`、学习 `#f59e0b`（ID 1/2/3；E2E 的 `resetData` 依赖这三个默认项目）。
- 数据库文件默认 `data/todo.db`（WAL，关闭后无残留 WAL 文件）；测试使用 `:memory:`。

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
```

## 7. 验证与关联

- API 自动化：`tests/*/api/*.test.js`（18 个用例 = 基线 9 个 + v2 新功能 9 个，见 [用例目录](../02-testing/test-case-catalog.md) 与 [tests/README.md](../../../tests/README.md)）。
- 端到端验证：`tests/*/e2e/`（30 个用例 = 基线 18 个 + v2 新功能 12 个）。
- 接口变更检查清单：更新 `server/app.js` → 更新对应的 `tests/<需求标题>/api/*.test.js` → 更新本文件 → 必要时更新 E2E 与 README。
