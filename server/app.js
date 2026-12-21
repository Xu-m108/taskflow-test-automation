import express from 'express';
import crypto from 'node:crypto';
import { SCHEMA_VERSION } from './db.js';
import {
  PRIORITIES,
  MAX_TITLE_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_PROJECT_NAME_LENGTH,
  MAX_SUBTASKS,
  MAX_SUBTASK_TITLE_LENGTH,
  MAX_REMINDER_OFFSET,
  pad2,
  isValidDateString,
  isValidTimeString,
  isValidLocalDateTime,
  localDateString,
  localNowString,
  localTimeString,
  addDays,
  diffLocalMinutes,
  computeReminderTime,
  isOverdue,
  normalizeRecurrence,
  parseRecurrence,
  nextOccurrenceDate,
  recurrenceLabel,
  escapeLike,
} from './domain.js';

export { PRIORITIES };

const MAX_VIEWS = 20;
const MAX_TEMPLATES = 20;
const MAX_VIEW_NAME_LENGTH = 20;
const MAX_TEMPLATE_NAME_LENGTH = 30;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const UNDO_TTL_MS = 10 * 60 * 1000;

const SORT_SQL = {
  created_desc: 't.completed ASC, t.created_at DESC, t.id DESC',
  due_asc:
    't.completed ASC, CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END ASC, t.due_date ASC, CASE WHEN t.due_time IS NULL THEN 1 ELSE 0 END ASC, t.due_time ASC, CASE t.priority WHEN \'high\' THEN 3 WHEN \'medium\' THEN 2 ELSE 1 END DESC, t.created_at ASC, t.id ASC',
  priority_desc:
    "t.completed ASC, CASE t.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, t.id DESC",
};

const VIEW_DEFAULT_DEFINITION = {
  projectIds: [],
  priorities: [],
  dueType: 'any',
  dueFrom: null,
  dueTo: null,
  status: 'all',
  sort: 'created_desc',
};

class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function validationError(fields) {
  const first = Object.values(fields)[0] || '请检查表单内容';
  return new HttpError(400, 'VALIDATION_ERROR', first, { fields });
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function toPositiveInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const n = Number(value);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
}

function bodyObject(req) {
  const body = req.body;
  if (body === undefined) return {};
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'INVALID_BODY', '请求体必须是一个 JSON 对象');
  }
  return body;
}

function queryString(query, key) {
  const value = query[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new HttpError(400, 'VALIDATION_ERROR', `查询参数 ${key} 无效`);
  }
  return value;
}

function parseCommaIntList(raw, message = '项目 ID 无效') {
  if (typeof raw !== 'string') throw new HttpError(400, 'VALIDATION_ERROR', message);
  const parts = raw.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return [];
  const ids = [];
  for (const part of parts) {
    const id = toPositiveInt(part);
    if (!id) throw new HttpError(400, 'VALIDATION_ERROR', message);
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

function parseCommaPriorities(raw) {
  if (typeof raw !== 'string') throw new HttpError(400, 'VALIDATION_ERROR', 'priority 参数无效');
  const parts = raw.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.some((part) => !PRIORITIES.includes(part))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'priority 参数无效');
  }
  return [...new Set(parts)];
}

function parseOptionalNowLocal(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (!isValidLocalDateTime(raw)) {
    throw validationError({ nowLocal: '当前时间格式无效' });
  }
  return raw;
}

function parseIfMatch(raw) {
  return raw === 'true' || raw === '1';
}

function cleanFilenameDate(date = new Date()) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

const TASK_SELECT = `
  SELECT t.id, t.title, t.notes, t.project_id, t.priority, t.due_date, t.due_time,
         t.completed, t.completed_at, t.recurrence_json, t.series_id,
         t.generated_from_id, t.reminder_offset, t.created_at, t.updated_at,
         p.name AS project_name, p.color AS project_color
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
`;

const PROJECT_SELECT = `
  SELECT p.id, p.name, p.color, p.created_at,
         COUNT(t.id) AS task_count,
         COALESCE(SUM(CASE WHEN t.completed = 0 THEN 1 ELSE 0 END), 0) AS active_count
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id
`;

function serializeProject(row) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    taskCount: Number(row.task_count),
    activeCount: Number(row.active_count),
    createdAt: row.created_at,
  };
}

function resolveTimeContext(source) {
  let today = null;
  let now = null;
  const rawNow = source.now;
  if (rawNow !== undefined && rawNow !== '') {
    if (!isValidLocalDateTime(rawNow)) throw new HttpError(400, 'VALIDATION_ERROR', 'now 参数无效');
    now = rawNow;
  }
  const rawToday = source.today;
  if (rawToday !== undefined && rawToday !== '') {
    if (!isValidDateString(rawToday)) throw new HttpError(400, 'VALIDATION_ERROR', 'today 参数无效');
    today = rawToday;
  }
  if (!today) today = now ? now.slice(0, 10) : localDateString();
  const nowTime = now ? now.slice(11, 16) : localTimeString();
  const nowLocal = now || `${today}T${nowTime}`;
  return { today, nowTime, nowLocal, hasNow: Boolean(now) };
}

function parseDateScopeQuery(raw) {
  if (raw === undefined || raw === '') return null;
  if (!['today', 'upcoming', 'overdue'].includes(raw)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'dateScope 参数无效');
  }
  return raw;
}

function addDateScope(where, params, scope, ctx) {
  if (!scope) return;
  if (scope === 'today') {
    where.push('t.due_date = ?');
    params.push(ctx.today);
  } else if (scope === 'upcoming') {
    where.push('t.due_date >= ? AND t.due_date <= ?');
    params.push(addDays(ctx.today, 1), addDays(ctx.today, 7));
  } else if (scope === 'overdue') {
    where.push(
      "t.completed = 0 AND t.due_date IS NOT NULL AND (t.due_date < ? OR (t.due_date = ? AND t.due_time IS NOT NULL AND t.due_time < ?))"
    );
    params.push(ctx.today, ctx.today, ctx.nowTime);
  }
}

function addProjectScope(where, params, raw, { allowMulti = true } = {}) {
  if (allowMulti && raw.projectIds !== undefined) {
    const ids = parseCommaIntList(raw.projectIds);
    if (ids.length > 0) {
      where.push(`t.project_id IN (${ids.map(() => '?').join(', ')})`);
      params.push(...ids);
    }
    return;
  }
  if (raw.projectId !== undefined && raw.projectId !== '') {
    const projectId = toPositiveInt(raw.projectId);
    if (!projectId) throw new HttpError(400, 'VALIDATION_ERROR', '项目 ID 无效');
    where.push('t.project_id = ?');
    params.push(projectId);
  }
}

function normalizeDueCondition(raw) {
  const dueType = raw.dueType === undefined || raw.dueType === '' ? 'any' : raw.dueType;
  if (!['any', 'today', 'upcoming', 'overdue', 'none', 'custom'].includes(dueType)) {
    throw new HttpError(400, 'VALIDATION_ERROR', '截止日期筛选无效');
  }
  let dueFrom = raw.dueFrom ?? null;
  let dueTo = raw.dueTo ?? null;
  if (dueFrom === '') dueFrom = null;
  if (dueTo === '') dueTo = null;
  if (dueType === 'custom') {
    if (!dueFrom && !dueTo) {
      throw new HttpError(400, 'VALIDATION_ERROR', '请至少填写自定义截止日期的开始或结束日期');
    }
    if (dueFrom && !isValidDateString(dueFrom)) {
      throw new HttpError(400, 'VALIDATION_ERROR', '开始日期格式无效');
    }
    if (dueTo && !isValidDateString(dueTo)) {
      throw new HttpError(400, 'VALIDATION_ERROR', '结束日期格式无效');
    }
    if (dueFrom && dueTo && dueFrom > dueTo) {
      throw new HttpError(400, 'VALIDATION_ERROR', '结束日期不能早于开始日期');
    }
  } else {
    dueFrom = null;
    dueTo = null;
  }
  return { dueType, dueFrom, dueTo };
}

function addDueCondition(where, params, cond, ctx) {
  if (cond.dueType === 'any') return;
  if (cond.dueType === 'today') {
    where.push('t.due_date = ?');
    params.push(ctx.today);
  } else if (cond.dueType === 'upcoming') {
    where.push('t.due_date >= ? AND t.due_date <= ?');
    params.push(addDays(ctx.today, 1), addDays(ctx.today, 7));
  } else if (cond.dueType === 'overdue') {
    where.push(
      "t.completed = 0 AND t.due_date IS NOT NULL AND (t.due_date < ? OR (t.due_date = ? AND t.due_time IS NOT NULL AND t.due_time < ?))"
    );
    params.push(ctx.today, ctx.today, ctx.nowTime);
  } else if (cond.dueType === 'none') {
    where.push('t.due_date IS NULL');
  } else if (cond.dueType === 'custom') {
    if (cond.dueFrom) {
      where.push('t.due_date IS NOT NULL AND t.due_date >= ?');
      params.push(cond.dueFrom);
    }
    if (cond.dueTo) {
      where.push('t.due_date IS NOT NULL AND t.due_date <= ?');
      params.push(cond.dueTo);
    }
  }
}

function addStatusFilter(where, status) {
  if (status === 'active') where.push('t.completed = 0');
  else if (status === 'completed') where.push('t.completed = 1');
}

function addSearchFilter(where, params, rawQ) {
  if (rawQ === undefined || rawQ === '') return;
  const q = rawQ.trim();
  if (!q) return;
  if (q.length > 100) throw new HttpError(400, 'VALIDATION_ERROR', '搜索关键词过长');
  const like = `%${escapeLike(q)}%`;
  where.push(
    "(t.title LIKE ? ESCAPE '\\' OR t.notes LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM subtasks st WHERE st.task_id = t.id AND st.title LIKE ? ESCAPE '\\'))"
  );
  params.push(like, like, like);
}

export function createApp({ db, publicDir = null }) {
  const app = express();
  app.disable('x-powered-by');

  const smallJson = express.json({ limit: '100kb' });
  const largeJson = express.json({ limit: '6mb' });
  app.use('/api', (req, res, next) => {
    if (req.method === 'POST' && req.path === '/import') return largeJson(req, res, next);
    return smallJson(req, res, next);
  });

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // ---------- 事务与通用数据访问辅助 ----------

  let transactionDepth = 0;

  function transaction(fn) {
    if (transactionDepth > 0) return fn();
    db.exec('BEGIN IMMEDIATE;');
    transactionDepth += 1;
    try {
      const result = fn();
      db.exec('COMMIT;');
      return result;
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback failure
      }
      throw err;
    } finally {
      transactionDepth -= 1;
    }
  }

  const findProject = (id) =>
    db.prepare(`${PROJECT_SELECT} WHERE p.id = ? GROUP BY p.id`).get(id);

  const projectExists = (id) =>
    Boolean(db.prepare('SELECT 1 AS ok FROM projects WHERE id = ?').get(id));

  const findTaskRow = (id) => db.prepare(`${TASK_SELECT} WHERE t.id = ?`).get(id);

  const findTaskRaw = (id) => db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);

  const findTask = (id) => {
    const row = findTaskRow(id);
    return row ? serializeTask(row) : null;
  };

  function requireProject(id) {
    const project = findProject(id);
    if (!project) throw new HttpError(404, 'PROJECT_NOT_FOUND', '项目不存在');
    return project;
  }

  function requireTaskRow(id) {
    const task = findTaskRow(id);
    if (!task) throw new HttpError(404, 'TASK_NOT_FOUND', '任务不存在');
    return task;
  }

  function requireTaskRaw(id) {
    const task = findTaskRaw(id);
    if (!task) throw new HttpError(404, 'TASK_NOT_FOUND', '任务不存在');
    return task;
  }

  function parsePathId(raw, notFoundMessage) {
    const id = toPositiveInt(raw);
    if (!id) throw new HttpError(404, 'NOT_FOUND', notFoundMessage);
    return id;
  }

  function getSubtasks(taskId) {
    return db
      .prepare('SELECT id, task_id, title, completed, position, created_at, updated_at FROM subtasks WHERE task_id = ? ORDER BY position ASC, id ASC')
      .all(taskId);
  }

  function serializeSubtask(row) {
    return {
      id: row.id,
      taskId: row.task_id,
      title: row.title,
      completed: Boolean(row.completed),
      position: row.position,
    };
  }

  function serializeTask(row) {
    return {
      id: row.id,
      title: row.title,
      notes: row.notes,
      projectId: row.project_id,
      priority: row.priority,
      dueDate: row.due_date ?? null,
      dueTime: row.due_time ?? null,
      completed: Boolean(row.completed),
      completedAt: row.completed_at ?? null,
      recurrence: parseRecurrence(row.recurrence_json),
      seriesId: row.series_id ?? null,
      generatedFromId: row.generated_from_id ?? null,
      reminderOffset: row.reminder_offset ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      project: {
        id: row.project_id,
        name: row.project_name,
        color: row.project_color,
      },
      subtasks: getSubtasks(row.id).map(serializeSubtask),
    };
  }

  function serializeTaskRow(row) {
    const full = row.project_name ? row : findTaskRow(row.id);
    return full ? serializeTask(full) : null;
  }

  function assertProjectsExist(ids) {
    for (const id of ids) {
      if (!projectExists(id)) {
        throw new HttpError(404, 'PROJECT_NOT_FOUND', '项目不存在');
      }
    }
  }

  function assertUniqueProjectName(name, excludeId = null) {
    const row = db
      .prepare('SELECT id FROM projects WHERE name = ? COLLATE NOCASE AND id != ?')
      .get(name, excludeId ?? 0);
    if (row) {
      throw new HttpError(409, 'PROJECT_NAME_TAKEN', `已存在名为「${name}」的项目`, {
        fields: { name: '已存在同名项目' },
      });
    }
  }

  function validateProjectFields(body, { partial }) {
    const fields = {};
    const out = {};

    if (!partial || 'name' in body) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) fields.name = '请输入项目名称';
      else if (name.length > MAX_PROJECT_NAME_LENGTH) {
        fields.name = `项目名称不能超过 ${MAX_PROJECT_NAME_LENGTH} 个字符`;
      } else {
        out.name = name;
      }
    }

    if ('color' in body) {
      if (typeof body.color !== 'string' || !HEX_COLOR.test(body.color)) {
        fields.color = '项目颜色格式无效';
      } else {
        out.color = body.color.toLowerCase();
      }
    } else if (!partial) {
      out.color = '#4f6ef7';
    }

    if (Object.keys(fields).length) throw validationError(fields);
    return out;
  }

  // ---------- 提醒同步 ----------

  function clearPendingReminders(taskId) {
    db.prepare("DELETE FROM reminders WHERE task_id = ? AND status = 'pending'").run(taskId);
  }

  function syncBaseReminder(taskId, { nowLocal = null } = {}) {
    clearPendingReminders(taskId);
    const row = findTaskRaw(taskId);
    if (!row || row.completed || !row.due_date || row.reminder_offset === null || row.reminder_offset === undefined) {
      return false;
    }
    const scheduledFor = computeReminderTime(row.due_date, row.due_time, row.reminder_offset);
    if (nowLocal && scheduledFor <= nowLocal) return false;
    db.prepare(
      "INSERT INTO reminders (task_id, scheduled_for, kind, status, missed, created_at) VALUES (?, ?, 'base', 'pending', 0, ?)"
    ).run(taskId, scheduledFor, new Date().toISOString());
    return true;
  }

  // ---------- 通知序列化 ----------

  function serializeReminder(row) {
    return {
      id: row.id,
      taskId: row.task_id,
      kind: row.kind,
      scheduledFor: row.scheduled_for,
      status: row.status,
      missed: Boolean(row.missed),
      unread: row.status === 'fired',
      createdAt: row.created_at,
      firedAt: row.fired_at ?? null,
      readAt: row.read_at ?? null,
      task: row.task_title
        ? {
            id: row.task_id,
            title: row.task_title,
            completed: Boolean(row.task_completed),
            dueDate: row.task_due_date ?? null,
            dueTime: row.task_due_time ?? null,
            project: {
              id: row.task_project_id,
              name: row.task_project_name,
              color: row.task_project_color,
            },
          }
        : null,
    };
  }

  function listNotifications() {
    const rows = db
      .prepare(
        `SELECT r.*, t.title AS task_title, t.completed AS task_completed,
                t.due_date AS task_due_date, t.due_time AS task_due_time,
                t.project_id AS task_project_id, p.name AS task_project_name, p.color AS task_project_color
         FROM reminders r
         LEFT JOIN tasks t ON t.id = r.task_id
         LEFT JOIN projects p ON p.id = t.project_id
         WHERE r.status IN ('fired', 'read')
         ORDER BY COALESCE(r.fired_at, r.created_at) DESC, r.id DESC
         LIMIT 100`
      )
      .all();
    const reminders = rows.map(serializeReminder);
    const unread = reminders.filter((item) => item.unread).length;
    return { reminders, unread };
  }

  // ---------- 备份与撤销通用快照 ----------

  function snapshotTasks(ids) {
    const unique = [...new Set(ids)];
    const snapshots = [];
    for (const id of unique) {
      const task = findTaskRaw(id);
      if (!task) continue;
      const subtasks = db.prepare('SELECT * FROM subtasks WHERE task_id = ? ORDER BY position ASC, id ASC').all(id);
      snapshots.push({ task, subtasks });
    }
    return snapshots;
  }

  function createUndo(kind, payload) {
    const now = Date.now();
    db.prepare('DELETE FROM undo_operations WHERE created_at < ?').run(now - UNDO_TTL_MS);
    const token = crypto.randomUUID();
    db.prepare('INSERT INTO undo_operations (token, kind, payload, created_at) VALUES (?, ?, ?, ?)').run(
      token,
      kind,
      JSON.stringify(payload),
      now
    );
    return token;
  }

  function restoreSnapshotTasks(snapshots, { nowLocal = null } = {}) {
    const restoredIds = [];
    for (const snapshot of snapshots) {
      const t = snapshot.task;
      db.prepare('DELETE FROM tasks WHERE id = ?').run(t.id);
      db.prepare(
        `INSERT INTO tasks
          (id, title, notes, project_id, priority, due_date, due_time, completed, completed_at,
           recurrence_json, series_id, generated_from_id, reminder_offset, pristine, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        t.id,
        t.title,
        t.notes,
        t.project_id,
        t.priority,
        t.due_date ?? null,
        t.due_time ?? null,
        t.completed ? 1 : 0,
        t.completed_at ?? null,
        t.recurrence_json ?? null,
        t.series_id ?? null,
        t.generated_from_id ?? null,
        t.reminder_offset ?? null,
        t.pristine ? 1 : 0,
        t.created_at,
        t.updated_at
      );
      for (const subtask of snapshot.subtasks || []) {
        db.prepare(
          `INSERT INTO subtasks (id, task_id, title, completed, position, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          subtask.id,
          t.id,
          subtask.title,
          subtask.completed ? 1 : 0,
          subtask.position ?? 0,
          subtask.created_at,
          subtask.updated_at
        );
      }
      restoredIds.push(t.id);
    }
    for (const id of restoredIds) syncBaseReminder(id, { nowLocal });
    return restoredIds;
  }

  // ---------- 子任务输入/写入 ----------

  function validateSubtasksInput(raw) {
    if (raw === undefined) return { provided: false, value: [] };
    if (raw === null) return { provided: true, value: [] };
    if (!Array.isArray(raw)) return { error: '子任务格式无效' };
    if (raw.length > MAX_SUBTASKS) return { error: `每个任务最多 ${MAX_SUBTASKS} 个子任务` };
    const out = [];
    for (const item of raw) {
      let title;
      let completed = false;
      let id = null;
      if (typeof item === 'string') {
        title = item.trim();
      } else if (isPlainObject(item)) {
        title = typeof item.title === 'string' ? item.title.trim() : '';
        if (item.completed !== undefined) {
          if (typeof item.completed !== 'boolean') return { error: '子任务完成状态无效' };
          completed = item.completed;
        }
        if (item.id !== undefined && item.id !== null) {
          const parsed = toPositiveInt(item.id);
          if (!parsed) return { error: '子任务不存在' };
          id = parsed;
        }
      } else {
        return { error: '子任务格式无效' };
      }
      if (!title) return { error: '子任务标题不能为空' };
      if (title.length > MAX_SUBTASK_TITLE_LENGTH) {
        return { error: `子任务标题不能超过 ${MAX_SUBTASK_TITLE_LENGTH} 个字符` };
      }
      out.push({ id, title, completed });
    }
    return { provided: true, value: out };
  }

  function createSubtasks(taskId, items, now) {
    const insert = db.prepare(
      'INSERT INTO subtasks (task_id, title, completed, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    items.forEach((item, index) => {
      insert.run(taskId, item.title, item.completed ? 1 : 0, index, now, now);
    });
  }

  function replaceSubtasks(taskId, items, now) {
    const existing = getSubtasks(taskId);
    const existingIds = new Set(existing.map((row) => row.id));
    const keepIds = new Set();
    const insert = db.prepare(
      'INSERT INTO subtasks (task_id, title, completed, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const update = db.prepare(
      'UPDATE subtasks SET title = ?, completed = ?, position = ?, updated_at = ? WHERE id = ? AND task_id = ?'
    );
    items.forEach((item, index) => {
      if (item.id && existingIds.has(item.id)) {
        update.run(item.title, item.completed ? 1 : 0, index, now, item.id, taskId);
        keepIds.add(item.id);
      } else {
        const info = insert.run(taskId, item.title, item.completed ? 1 : 0, index, now, now);
        keepIds.add(Number(info.lastInsertRowid));
      }
    });
    const del = db.prepare('DELETE FROM subtasks WHERE id = ? AND task_id = ?');
    for (const row of existing) {
      if (!keepIds.has(row.id)) del.run(row.id, taskId);
    }
  }

  // ---------- 重复任务下一期生成 ----------

  function createNextOccurrence(taskRow, { baseDate, completionDate, now, generatedFromId, nowLocal = null }) {
    const recurrence = parseRecurrence(taskRow.recurrence_json);
    if (!recurrence) return null;
    const nextDate = nextOccurrenceDate(
      baseDate > completionDate ? baseDate : completionDate,
      recurrence
    );
    if (!nextDate) return null;
    const seriesId = taskRow.series_id || crypto.randomUUID();
    const info = db
      .prepare(
        `INSERT INTO tasks
          (title, notes, project_id, priority, due_date, due_time, completed, completed_at,
           recurrence_json, series_id, generated_from_id, reminder_offset, pristine, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(
        taskRow.title,
        taskRow.notes,
        taskRow.project_id,
        taskRow.priority,
        nextDate,
        taskRow.due_time ?? null,
        taskRow.recurrence_json,
        seriesId,
        generatedFromId ?? null,
        taskRow.reminder_offset ?? null,
        now,
        now
      );
    const nextId = Number(info.lastInsertRowid);
    if (!taskRow.series_id) {
      db.prepare('UPDATE tasks SET series_id = ? WHERE id = ?').run(seriesId, taskRow.id);
    }
    const subtasks = getSubtasks(taskRow.id);
    createSubtasks(nextId, subtasks.map((st) => ({ title: st.title, completed: false })), now);
    syncBaseReminder(nextId, { nowLocal });
    return { id: nextId, created_at: now };
  }

  function findUnmodifiedGeneratedNext(parentId) {
    return db
      .prepare(
        'SELECT * FROM tasks WHERE generated_from_id = ? AND completed = 0 AND pristine = 1 ORDER BY id DESC'
      )
      .all(parentId);
  }

  // ---------- 健康检查 ----------

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  // ---------- 项目 ----------

  app.get('/api/projects', (req, res) => {
    const rows = db.prepare(`${PROJECT_SELECT} GROUP BY p.id ORDER BY p.id ASC`).all();
    res.json({ projects: rows.map(serializeProject) });
  });

  app.post('/api/projects', (req, res) => {
    const body = bodyObject(req);
    const data = validateProjectFields(body, { partial: false });
    assertUniqueProjectName(data.name);

    const info = db
      .prepare('INSERT INTO projects (name, color, created_at) VALUES (?, ?, ?)')
      .run(data.name, data.color, new Date().toISOString());

    res.status(201).json({ project: serializeProject(findProject(Number(info.lastInsertRowid))) });
  });

  app.patch('/api/projects/:id', (req, res) => {
    const id = parsePathId(req.params.id, '项目不存在');
    const existing = requireProject(id);
    const body = bodyObject(req);
    const data = validateProjectFields(body, { partial: true });

    if (data.name) assertUniqueProjectName(data.name, id);

    const nextName = data.name ?? existing.name;
    const nextColor = data.color ?? existing.color;
    db.prepare('UPDATE projects SET name = ?, color = ? WHERE id = ?').run(nextName, nextColor, id);

    res.json({ project: serializeProject(findProject(id)) });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const id = parsePathId(req.params.id, '项目不存在');
    requireProject(id);

    const projectCount = Number(db.prepare('SELECT COUNT(*) AS count FROM projects').get().count);
    if (projectCount <= 1) {
      throw new HttpError(409, 'LAST_PROJECT', '至少需要保留一个项目，无法删除最后一个项目');
    }

    const taskCount = Number(
      db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE project_id = ?').get(id).count
    );
    const force = parseIfMatch(req.query.force);
    if (taskCount > 0 && !force) {
      throw new HttpError(
        409,
        'PROJECT_NOT_EMPTY',
        `该项目下还有 ${taskCount} 个任务，请确认后再删除`,
        { taskCount }
      );
    }

    transaction(() => {
      const fallback = db.prepare('SELECT id FROM projects WHERE id != ? ORDER BY id ASC LIMIT 1').get(id);
      db.prepare('UPDATE templates SET project_id = ? WHERE project_id = ?').run(fallback.id, id);
      db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    });
    res.json({ deleted: true, deletedTasks: taskCount });
  });

  // ---------- 统计 / 导航计数 ----------

  app.get('/api/stats', (req, res) => {
    const ctx = resolveTimeContext(req.query);
    const dateScope = parseDateScopeQuery(queryString(req.query, 'dateScope'));
    const dueCondition = normalizeDueCondition({
      dueType: queryString(req.query, 'dueType'),
      dueFrom: queryString(req.query, 'dueFrom'),
      dueTo: queryString(req.query, 'dueTo'),
    });

    const where = [];
    const params = [];

    if (dateScope) addDateScope(where, params, dateScope, ctx);
    addProjectScope(where, params, {
      projectId: queryString(req.query, 'projectId'),
      projectIds: queryString(req.query, 'projectIds'),
    });
    const rawProjectId = queryString(req.query, 'projectId');
    if (rawProjectId !== undefined && rawProjectId !== '') {
      const pid = toPositiveInt(rawProjectId);
      if (!pid) throw new HttpError(400, 'VALIDATION_ERROR', '项目 ID 无效');
      requireProject(pid);
    } else if (queryString(req.query, 'projectIds') !== undefined) {
      const ids = parseCommaIntList(queryString(req.query, 'projectIds'));
      assertProjectsExist(ids);
    }
    addDueCondition(where, params, dueCondition, ctx);

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const row = db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN t.completed = 0 THEN 1 ELSE 0 END), 0) AS active,
           COALESCE(SUM(CASE WHEN t.completed = 1 THEN 1 ELSE 0 END), 0) AS completed,
           COALESCE(SUM(CASE WHEN t.completed = 0 AND t.due_date IS NOT NULL AND
             (t.due_date < ? OR (t.due_date = ? AND t.due_time IS NOT NULL AND t.due_time < ?))
             THEN 1 ELSE 0 END), 0) AS overdue,
           COALESCE(SUM(CASE WHEN t.completed = 0 AND t.due_date = ? THEN 1 ELSE 0 END), 0) AS due_today
         FROM tasks t ${whereSql}`
      )
      .get(ctx.today, ctx.today, ctx.nowTime, ctx.today, ...params);

    const total = Number(row.total);
    const completed = Number(row.completed);
    res.json({
      total,
      active: Number(row.active),
      completed,
      overdue: Number(row.overdue),
      dueToday: Number(row.due_today),
      completionRate: total === 0 ? 0 : Math.round((completed / total) * 100),
    });
  });

  app.get('/api/nav-counts', (req, res) => {
    const ctx = resolveTimeContext(req.query);
    const countByWhere = (where, params) => {
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      return Number(
        db.prepare(`SELECT COUNT(*) AS count FROM tasks t ${whereSql}`).get(...params).count
      );
    };

    const todayWhere = ["t.completed = 0", 't.due_date = ?'];
    const upcomingWhere = ["t.completed = 0", 't.due_date >= ?', 't.due_date <= ?'];
    const overdueWhere = [
      't.completed = 0',
      't.due_date IS NOT NULL',
      '(t.due_date < ? OR (t.due_date = ? AND t.due_time IS NOT NULL AND t.due_time < ?))',
    ];

    const views = {};
    const viewRows = db.prepare('SELECT id, definition FROM saved_views ORDER BY id ASC').all();
    for (const row of viewRows) {
      let def;
      try {
        def = { ...VIEW_DEFAULT_DEFINITION, ...JSON.parse(row.definition) };
      } catch {
        def = { ...VIEW_DEFAULT_DEFINITION };
      }
      const where = [];
      const params = [];
      buildViewWhere(where, params, def, ctx, { forceIncomplete: true });
      views[row.id] = countByWhere(where, params);
    }

    res.json({
      today: countByWhere(todayWhere, [ctx.today]),
      upcoming: countByWhere(upcomingWhere, [addDays(ctx.today, 1), addDays(ctx.today, 7)]),
      overdue: countByWhere(overdueWhere, [ctx.today, ctx.today, ctx.nowTime]),
      views,
    });
  });

  // ---------- 任务查询 ----------

  app.get('/api/tasks', (req, res) => {
    const status = queryString(req.query, 'status') ?? 'all';
    const rawPriority = queryString(req.query, 'priority');
    const rawQ = queryString(req.query, 'q');
    const sort = queryString(req.query, 'sort') ?? 'created_desc';
    const dueTypeRaw = queryString(req.query, 'dueType');
    const dueFromRaw = queryString(req.query, 'dueFrom');
    const dueToRaw = queryString(req.query, 'dueTo');
    const ctx = resolveTimeContext(req.query);

    if (!['all', 'active', 'completed'].includes(status)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'status 参数无效');
    }
    if (!(sort in SORT_SQL)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'sort 参数无效');
    }
    const priorities = rawPriority !== undefined && rawPriority !== '' ? parseCommaPriorities(rawPriority) : [];
    const dueCondition = normalizeDueCondition({
      dueType: dueTypeRaw,
      dueFrom: dueFromRaw,
      dueTo: dueToRaw,
    });
    const dateScope = parseDateScopeQuery(queryString(req.query, 'dateScope'));

    const where = [];
    const params = [];

    if (dateScope) addDateScope(where, params, dateScope, ctx);
    addProjectScope(where, params, {
      projectId: queryString(req.query, 'projectId'),
      projectIds: queryString(req.query, 'projectIds'),
    });
    const rawProjectId = queryString(req.query, 'projectId');
    if (rawProjectId !== undefined && rawProjectId !== '') {
      const pid = toPositiveInt(rawProjectId);
      if (!pid) throw new HttpError(400, 'VALIDATION_ERROR', '项目 ID 无效');
      requireProject(pid);
    } else if (queryString(req.query, 'projectIds') !== undefined) {
      const ids = parseCommaIntList(queryString(req.query, 'projectIds'));
      assertProjectsExist(ids);
    }
    addDueCondition(where, params, dueCondition, ctx);
    addStatusFilter(where, status);
    if (priorities.length > 0) {
      where.push(`t.priority IN (${priorities.map(() => '?').join(', ')})`);
      params.push(...priorities);
    }
    addSearchFilter(where, params, rawQ);

    const sql = `${TASK_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${SORT_SQL[sort]}`;
    const tasks = db.prepare(sql).all(...params).map(serializeTask);
    res.json({ tasks, count: tasks.length });
  });

  app.get('/api/tasks/:id', (req, res) => {
    const id = parsePathId(req.params.id, '任务不存在');
    const task = findTask(id);
    if (!task) throw new HttpError(404, 'TASK_NOT_FOUND', '任务不存在');
    res.json({ task });
  });

  // ---------- 创建任务 ----------

  app.post('/api/tasks', (req, res) => {
    const body = bodyObject(req);
    const fields = {};
    const out = {};

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) fields.title = '请输入任务标题';
    else if (title.length > MAX_TITLE_LENGTH) {
      fields.title = `任务标题不能超过 ${MAX_TITLE_LENGTH} 个字符`;
    } else out.title = title;

    if (body.notes !== undefined && body.notes !== null) {
      if (typeof body.notes !== 'string') fields.notes = '备注必须是文本';
      else {
        const notes = body.notes.trim();
        if (notes.length > MAX_NOTES_LENGTH) {
          fields.notes = `备注不能超过 ${MAX_NOTES_LENGTH} 个字符`;
        } else out.notes = notes;
      }
    } else out.notes = '';

    if (body.priority !== undefined && body.priority !== null) {
      if (!PRIORITIES.includes(body.priority)) fields.priority = '优先级无效';
      else out.priority = body.priority;
    } else out.priority = 'medium';

    if (body.dueDate !== undefined && body.dueDate !== null && body.dueDate !== '') {
      if (!isValidDateString(body.dueDate)) fields.dueDate = '截止日期格式无效';
      else out.dueDate = body.dueDate;
    } else out.dueDate = null;

    if (body.dueTime !== undefined && body.dueTime !== null && body.dueTime !== '') {
      if (!isValidTimeString(body.dueTime)) fields.dueTime = '截止时间格式无效（HH:mm）';
      else out.dueTime = body.dueTime;
    } else out.dueTime = null;

    if (out.dueDate === null && out.dueTime !== null) {
      fields.dueTime = '请先设置截止日期';
    }

    if (body.reminderOffset !== undefined && body.reminderOffset !== null && body.reminderOffset !== '') {
      const value = typeof body.reminderOffset === 'boolean' ? NaN : Number(body.reminderOffset);
      if (!Number.isInteger(value) || value < 0 || value > MAX_REMINDER_OFFSET) {
        fields.reminderOffset = `提醒提前量需为 0–${MAX_REMINDER_OFFSET} 分钟`;
      } else {
        out.reminderOffset = value;
      }
    } else out.reminderOffset = null;

    if (out.reminderOffset !== null && out.dueDate === null) {
      fields.reminderOffset = '请先设置截止日期';
    }

    let recurrence = null;
    if (body.recurrence !== undefined && body.recurrence !== null) {
      const parsed = normalizeRecurrence(body.recurrence, out.dueDate);
      if (parsed.error) fields.recurrence = parsed.error;
      else recurrence = parsed.value;
    }
    if (recurrence && !out.dueDate) {
      fields.dueDate = '重复任务必须设置截止日期';
    }

    if (body.projectId === undefined || body.projectId === null || body.projectId === '') {
      fields.projectId = '请选择项目';
    } else {
      const projectId = toPositiveInt(body.projectId);
      if (!projectId) fields.projectId = '项目无效';
      else if (!projectExists(projectId)) fields.projectId = '项目不存在';
      else out.projectId = projectId;
    }

    const subtasks = validateSubtasksInput(body.subtasks);
    if (subtasks.error) fields.subtasks = subtasks.error;

    const nowLocal = parseOptionalNowLocal(body.nowLocal);

    if (Object.keys(fields).length) throw validationError(fields);

    const now = new Date().toISOString();
    const seriesId = recurrence ? crypto.randomUUID() : null;
    let taskId;
    transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO tasks
            (title, notes, project_id, priority, due_date, due_time, completed, recurrence_json,
             series_id, generated_from_id, reminder_offset, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, NULL, ?, ?, ?)`
        )
        .run(
          out.title,
          out.notes,
          out.projectId,
          out.priority,
          out.dueDate,
          out.dueTime,
          recurrence ? JSON.stringify(recurrence) : null,
          seriesId,
          out.reminderOffset,
          now,
          now
        );
      taskId = Number(info.lastInsertRowid);
      createSubtasks(taskId, subtasks.value, now);
      syncBaseReminder(taskId, { nowLocal });
    });

    const reminderScheduled = Boolean(
      out.reminderOffset !== null && out.dueDate && db.prepare("SELECT 1 AS ok FROM reminders WHERE task_id = ? AND status = 'pending'").get(taskId)
    );
    res.status(201).json({ task: serializeTask(findTaskRow(taskId)), reminderScheduled });
  });

  // ---------- 更新任务 ----------

  app.patch('/api/tasks/:id', (req, res) => {
    const id = parsePathId(req.params.id, '任务不存在');
    const existing = requireTaskRaw(id);
    const body = bodyObject(req);
    const fields = {};
    const updates = {};

    if ('title' in body) {
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) fields.title = '请输入任务标题';
      else if (title.length > MAX_TITLE_LENGTH) {
        fields.title = `任务标题不能超过 ${MAX_TITLE_LENGTH} 个字符`;
      } else updates.title = title;
    }

    if ('notes' in body) {
      if (body.notes === null) updates.notes = '';
      else if (typeof body.notes !== 'string') fields.notes = '备注必须是文本';
      else {
        const notes = body.notes.trim();
        if (notes.length > MAX_NOTES_LENGTH) {
          fields.notes = `备注不能超过 ${MAX_NOTES_LENGTH} 个字符`;
        } else updates.notes = notes;
      }
    }

    if ('priority' in body) {
      if (!PRIORITIES.includes(body.priority)) fields.priority = '优先级无效';
      else updates.priority = body.priority;
    }

    let dueDate = existing.due_date ?? null;
    if ('dueDate' in body) {
      if (body.dueDate === null || body.dueDate === '') dueDate = null;
      else if (!isValidDateString(body.dueDate)) fields.dueDate = '截止日期格式无效';
      else dueDate = body.dueDate;
    }

    let dueTime = existing.due_time ?? null;
    if ('dueTime' in body) {
      if (body.dueTime === null || body.dueTime === '') dueTime = null;
      else if (!isValidTimeString(body.dueTime)) fields.dueTime = '截止时间格式无效（HH:mm）';
      else dueTime = body.dueTime;
    }
    if (dueDate === null) {
      if ('dueTime' in body && dueTime !== null) fields.dueTime = '请先设置截止日期';
      dueTime = null;
    }

    let reminderOffset = existing.reminder_offset ?? null;
    let reminderOffsetExplicit = false;
    if ('reminderOffset' in body) {
      reminderOffsetExplicit = true;
      if (body.reminderOffset === null || body.reminderOffset === '') reminderOffset = null;
      else {
        const value = typeof body.reminderOffset === 'boolean' ? NaN : Number(body.reminderOffset);
        if (!Number.isInteger(value) || value < 0 || value > MAX_REMINDER_OFFSET) {
          fields.reminderOffset = `提醒提前量需为 0–${MAX_REMINDER_OFFSET} 分钟`;
        } else reminderOffset = value;
      }
    }
    if (dueDate === null) {
      if (reminderOffsetExplicit && reminderOffset !== null) fields.reminderOffset = '请先设置截止日期';
      reminderOffset = null;
    } else if (reminderOffset !== null && (!Number.isInteger(reminderOffset) || reminderOffset < 0 || reminderOffset > MAX_REMINDER_OFFSET)) {
      fields.reminderOffset = `提醒提前量需为 0–${MAX_REMINDER_OFFSET} 分钟`;
    }

    let recurrence = parseRecurrence(existing.recurrence_json);
    let recurrenceExplicit = false;
    if ('recurrence' in body) {
      recurrenceExplicit = true;
      if (body.recurrence === null) recurrence = null;
      else {
        const parsed = normalizeRecurrence(body.recurrence, dueDate);
        if (parsed.error) fields.recurrence = parsed.error;
        else recurrence = parsed.value;
      }
    }
    if (dueDate === null) {
      if (recurrenceExplicit && recurrence !== null) fields.dueDate = '重复任务必须设置截止日期';
      recurrence = null;
    } else if (recurrence) {
      if (recurrence.endDate && recurrence.endDate < dueDate) {
        if (recurrenceExplicit) fields.recurrence = '重复结束日期不能早于截止日期';
        else fields.dueDate = '截止日期不能晚于重复结束日期';
      }
    }
    if (recurrence && dueDate === null) fields.dueDate = '重复任务必须设置截止日期';

    if ('projectId' in body) {
      const projectId = toPositiveInt(body.projectId);
      if (!projectId) fields.projectId = '项目无效';
      else if (!projectExists(projectId)) fields.projectId = '项目不存在';
      else updates.projectId = projectId;
    }

    if ('completed' in body) {
      if (typeof body.completed !== 'boolean') fields.completed = '完成状态无效';
      else updates.completed = body.completed ? 1 : 0;
    }

    let subtasksInput = { provided: false, value: [] };
    if ('subtasks' in body) {
      subtasksInput = validateSubtasksInput(body.subtasks);
      if (subtasksInput.error) fields.subtasks = subtasksInput.error;
    }

    const nowLocal = parseOptionalNowLocal(body.nowLocal);
    let completionDate = null;
    if (body.completedDate !== undefined && body.completedDate !== null && body.completedDate !== '') {
      if (!isValidDateString(body.completedDate)) fields.completedDate = '完成日期格式无效';
      else completionDate = body.completedDate;
    }

    if (Object.keys(fields).length) throw validationError(fields);

    const now = new Date().toISOString();
    const wasCompleted = Boolean(existing.completed);
    const willComplete = 'completed' in updates && updates.completed === 1;
    const newlyCompleted = willComplete && !wasCompleted;
    const newlyUncompleted = 'completed' in updates && updates.completed === 0 && wasCompleted;

    const next = {
      title: updates.title ?? existing.title,
      notes: updates.notes ?? existing.notes,
      projectId: updates.projectId ?? existing.project_id,
      priority: updates.priority ?? existing.priority,
      dueDate,
      dueTime,
      completed: updates.completed ?? existing.completed,
      completedAt: existing.completed_at ?? null,
      recurrence,
      seriesId: recurrence ? existing.series_id || crypto.randomUUID() : null,
      reminderOffset,
    };
    if ('completed' in updates) {
      next.completedAt = updates.completed === 1 ? (wasCompleted ? existing.completed_at : now) : null;
    }

    let nextOccurrence = null;
    const rolledBackTaskIds = [];

    transaction(() => {
      db.prepare(
        `UPDATE tasks
         SET title = ?, notes = ?, project_id = ?, priority = ?, due_date = ?, due_time = ?,
             completed = ?, completed_at = ?, recurrence_json = ?, series_id = ?, reminder_offset = ?,
             pristine = 0, updated_at = ?
         WHERE id = ?`
      ).run(
        next.title,
        next.notes,
        next.projectId,
        next.priority,
        next.dueDate,
        next.dueTime,
        next.completed,
        next.completedAt,
        next.recurrence ? JSON.stringify(next.recurrence) : null,
        next.seriesId,
        next.reminderOffset,
        now,
        id
      );

      if (subtasksInput.provided) {
        replaceSubtasks(id, subtasksInput.value, now);
      }
      if (newlyCompleted) {
        db.prepare('UPDATE subtasks SET completed = 1, updated_at = ? WHERE task_id = ?').run(now, id);
      }

      // 仅当完成状态、截止日期/时间或提醒提前量变化时才重排提醒；
      // 仅编辑标题、备注、子任务等字段时保留尚未触发的提醒（含稍后提醒）。
      if (
        newlyCompleted ||
        newlyUncompleted ||
        'dueDate' in body ||
        'dueTime' in body ||
        'reminderOffset' in body
      ) {
        syncBaseReminder(id, { nowLocal });
      }

      if (newlyCompleted && next.recurrence) {
        const updatedRow = findTaskRaw(id);
        nextOccurrence = createNextOccurrence(updatedRow, {
          baseDate: updatedRow.due_date,
          completionDate: completionDate || localDateString(),
          now,
          generatedFromId: id,
          nowLocal,
        });
      }

      if (newlyUncompleted) {
        const candidates = findUnmodifiedGeneratedNext(id);
        for (const candidate of candidates) {
          db.prepare('DELETE FROM tasks WHERE id = ?').run(candidate.id);
          rolledBackTaskIds.push(candidate.id);
        }
      }
    });

    res.json({
      task: serializeTask(findTaskRow(id)),
      nextTask: nextOccurrence ? serializeTask(findTaskRow(nextOccurrence.id)) : null,
      rolledBackTaskIds,
      reminderScheduled: Boolean(
        next.reminderOffset !== null && next.dueDate && db.prepare("SELECT 1 AS ok FROM reminders WHERE task_id = ? AND status = 'pending'").get(id)
      ),
    });
  });

  // ---------- 删除 / 清除 / 批量 / 跳过 ----------

  app.delete('/api/tasks/:id', (req, res) => {
    const id = parsePathId(req.params.id, '任务不存在');
    requireTaskRow(id);
    let token = null;
    transaction(() => {
      const snapshot = snapshotTasks([id]);
      db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      token = createUndo('delete_tasks', { tasks: snapshot });
    });
    if (token) res.set('X-Undo-Token', token);
    res.status(204).end();
  });

  app.post('/api/tasks/clear-completed', (req, res) => {
    const body = bodyObject(req);
    let projectId = null;
    if (body.projectId !== undefined && body.projectId !== null && body.projectId !== '') {
      projectId = toPositiveInt(body.projectId);
      if (!projectId) throw new HttpError(400, 'VALIDATION_ERROR', '项目无效');
      requireProject(projectId);
    }

    let deleted = 0;
    let token = null;
    transaction(() => {
      const rows = projectId
        ? db.prepare('SELECT id FROM tasks WHERE completed = 1 AND project_id = ? ORDER BY id ASC').all(projectId)
        : db.prepare('SELECT id FROM tasks WHERE completed = 1 ORDER BY id ASC').all();
      const ids = rows.map((row) => row.id);
      const snapshot = snapshotTasks(ids);
      const info = projectId
        ? db.prepare('DELETE FROM tasks WHERE completed = 1 AND project_id = ?').run(projectId)
        : db.prepare('DELETE FROM tasks WHERE completed = 1').run();
      deleted = Number(info.changes);
      if (deleted > 0) token = createUndo('clear_completed', { tasks: snapshot });
    });

    if (token) res.set('X-Undo-Token', token);
    res.json({ deleted });
  });

  app.post('/api/tasks/batch', (req, res) => {
    const body = bodyObject(req);
    const action = body.action;
    const allowed = ['complete', 'uncomplete', 'move', 'priority', 'dueDate', 'delete'];
    if (!allowed.includes(action)) {
      throw validationError({ action: '批量操作类型无效' });
    }
    if (!Array.isArray(body.ids) || body.ids.length === 0) {
      throw validationError({ ids: '请选择要操作的任务' });
    }
    const ids = [];
    for (const raw of body.ids) {
      const id = toPositiveInt(raw);
      if (!id) throw validationError({ ids: '任务 ID 无效' });
      if (!ids.includes(id)) ids.push(id);
    }
    if (ids.length > 5000) throw validationError({ ids: '一次最多操作 5000 个任务' });

    const now = new Date().toISOString();
    const nowLocal = parseOptionalNowLocal(body.nowLocal);
    const ctxToday = body.today !== undefined && body.today !== '' && body.today !== null ? body.today : null;
    if (ctxToday !== null && !isValidDateString(ctxToday)) throw validationError({ today: 'today 参数无效' });

    let extra = null;
    if (action === 'move') {
      const projectId = toPositiveInt(body.projectId);
      if (!projectId) throw validationError({ projectId: '项目无效' });
      if (!projectExists(projectId)) throw validationError({ projectId: '项目不存在' });
      extra = { projectId };
    } else if (action === 'priority') {
      if (!PRIORITIES.includes(body.priority)) throw validationError({ priority: '优先级无效' });
      extra = { priority: body.priority };
    } else if (action === 'dueDate') {
      if (body.dueDate === null || body.dueDate === '' || body.dueDate === undefined) {
        extra = { dueDate: null };
      } else if (!isValidDateString(body.dueDate)) {
        throw validationError({ dueDate: '截止日期格式无效' });
      } else {
        extra = { dueDate: body.dueDate };
      }
    } else if (action === 'complete' || action === 'uncomplete') {
      let completionDate = localDateString();
      if (body.completedDate !== undefined && body.completedDate !== null && body.completedDate !== '') {
        if (!isValidDateString(body.completedDate)) throw validationError({ completedDate: '完成日期格式无效' });
        completionDate = body.completedDate;
      }
      extra = { completionDate };
    }

    const rows = ids.map((id) => findTaskRaw(id));
    const missing = ids.find((id, index) => !rows[index]);
    if (missing) throw new HttpError(404, 'TASK_NOT_FOUND', '任务不存在');

    let kind = 'batch';
    let payload = null;
    let message = '';
    let generatedCount = 0;
    let rolledBackCount = 0;

    transaction(() => {
      const snapshot = snapshotTasks(ids);
      if (action === 'complete') {
        const generated = [];
        for (const row of rows) {
          if (row.completed) continue;
          db.prepare('UPDATE tasks SET completed = 1, completed_at = ?, pristine = 0, updated_at = ? WHERE id = ?').run(now, now, row.id);
          db.prepare('UPDATE subtasks SET completed = 1, updated_at = ? WHERE task_id = ?').run(now, row.id);
          syncBaseReminder(row.id, { nowLocal });
          const updatedRow = findTaskRaw(row.id);
          if (updatedRow.recurrence_json) {
            const next = createNextOccurrence(updatedRow, {
              baseDate: updatedRow.due_date,
              completionDate: extra.completionDate,
              now,
              generatedFromId: row.id,
              nowLocal,
            });
            if (next) generated.push(next);
          }
        }
        generatedCount = generated.length;
        payload = { action, tasks: snapshot, generated };
        message = `已将 ${ids.length} 个任务标记为完成`;
      } else if (action === 'uncomplete') {
        const removedNext = [];
        for (const row of rows) {
          if (!row.completed) continue;
          db.prepare('UPDATE tasks SET completed = 0, completed_at = NULL, pristine = 0, updated_at = ? WHERE id = ?').run(now, row.id);
          const candidates = findUnmodifiedGeneratedNext(row.id);
          for (const candidate of candidates) {
            const candidateSnapshot = snapshotTasks([candidate.id]);
            removedNext.push(...candidateSnapshot);
            db.prepare('DELETE FROM tasks WHERE id = ?').run(candidate.id);
            rolledBackCount += 1;
          }
          syncBaseReminder(row.id, { nowLocal });
        }
        payload = { action, tasks: snapshot, removedNext };
        message = `已将 ${ids.length} 个任务标记为未完成`;
      } else if (action === 'move') {
        const update = db.prepare('UPDATE tasks SET project_id = ?, pristine = 0, updated_at = ? WHERE id = ?');
        for (const id of ids) update.run(extra.projectId, now, id);
        payload = { action, tasks: snapshot };
        message = `已将 ${ids.length} 个任务移动到新项目`;
      } else if (action === 'priority') {
        const update = db.prepare('UPDATE tasks SET priority = ?, pristine = 0, updated_at = ? WHERE id = ?');
        for (const id of ids) update.run(extra.priority, now, id);
        payload = { action, tasks: snapshot };
        message = `已修改 ${ids.length} 个任务的优先级`;
      } else if (action === 'dueDate') {
        const update = db.prepare(
          'UPDATE tasks SET due_date = ?, due_time = ?, reminder_offset = ?, pristine = 0, updated_at = ? WHERE id = ?'
        );
        for (const id of ids) {
          const row = findTaskRaw(id);
          if (extra.dueDate === null) {
            update.run(null, null, null, now, id);
          } else {
            update.run(extra.dueDate, row.due_time ?? null, row.reminder_offset ?? null, now, id);
          }
          syncBaseReminder(id, { nowLocal });
        }
        payload = { action, tasks: snapshot };
        message = extra.dueDate === null ? `已清除 ${ids.length} 个任务的截止日期` : `已将 ${ids.length} 个任务改期`;
      } else if (action === 'delete') {
        const del = db.prepare('DELETE FROM tasks WHERE id = ?');
        for (const id of ids) del.run(id);
        payload = { action, tasks: snapshot };
        message = `已删除 ${ids.length} 个任务`;
      }
    });

    const undoToken = payload && payload.tasks.length > 0 ? createUndo(kind, payload) : null;
    res.json({
      affected: ids.length,
      undoToken,
      message,
      action,
      generatedCount,
      rolledBackCount,
    });
  });

  app.post('/api/tasks/:id/skip', (req, res) => {
    const id = parsePathId(req.params.id, '任务不存在');
    const body = bodyObject(req);
    const row = requireTaskRaw(id);
    const recurrence = parseRecurrence(row.recurrence_json);
    if (!recurrence) throw validationError({ recurrence: '该任务不是重复任务' });
    if (row.completed) throw validationError({ completed: '只能跳过尚未完成的重复任务' });
    let today = localDateString();
    if (body.today !== undefined && body.today !== null && body.today !== '') {
      if (!isValidDateString(body.today)) throw validationError({ today: 'today 参数无效' });
      today = body.today;
    }
    const now = new Date().toISOString();
    const nowLocal = parseOptionalNowLocal(body.nowLocal);
    let nextOccurrence = null;
    transaction(() => {
      const snapshot = { ...row, completed: 0, completed_at: null, updated_at: now };
      nextOccurrence = createNextOccurrence(snapshot, {
        baseDate: row.due_date,
        completionDate: today,
        now,
        generatedFromId: null,
        nowLocal,
      });
      db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    });
    res.json({
      skipped: true,
      ended: !nextOccurrence,
      task: nextOccurrence ? serializeTask(findTaskRow(nextOccurrence.id)) : null,
    });
  });

  // ---------- 撤销 ----------

  app.post('/api/undo/:token', (req, res) => {
    const token = req.params.token;
    const body = bodyObject(req);
    const nowLocal = parseOptionalNowLocal(body.nowLocal);
    const record = db.prepare('SELECT * FROM undo_operations WHERE token = ?').get(token);
    if (!record || Date.now() - Number(record.created_at) > UNDO_TTL_MS) {
      if (record) db.prepare('DELETE FROM undo_operations WHERE token = ?').run(token);
      throw new HttpError(410, 'UNDO_EXPIRED', '撤销已过期，无法恢复');
    }
    const payload = JSON.parse(record.payload);
    transaction(() => {
      if (record.kind === 'delete_tasks' || record.kind === 'clear_completed') {
        restoreSnapshotTasks(payload.tasks || [], { nowLocal });
      } else if (record.kind === 'batch') {
        if (payload.action === 'complete') {
          for (const generated of payload.generated || []) {
            db.prepare(
              'DELETE FROM tasks WHERE id = ? AND generated_from_id IS NOT NULL AND completed = 0 AND pristine = 1'
            ).run(generated.id);
          }
          restoreSnapshotTasks(payload.tasks || [], { nowLocal });
        } else if (payload.action === 'uncomplete') {
          restoreSnapshotTasks(payload.tasks || [], { nowLocal });
          restoreSnapshotTasks(payload.removedNext || [], { nowLocal });
        } else {
          restoreSnapshotTasks(payload.tasks || [], { nowLocal });
        }
      }
      db.prepare('DELETE FROM undo_operations WHERE token = ?').run(token);
    });
    res.json({ restored: true, kind: record.kind });
  });

  // ---------- 自定义筛选视图 ----------

  function normalizeViewDefinition(raw, { existing = null } = {}) {
    const merged = { ...VIEW_DEFAULT_DEFINITION, ...(existing || {}), ...(isPlainObject(raw) ? raw : {}) };
    const def = { ...VIEW_DEFAULT_DEFINITION };

    if (Array.isArray(merged.projectIds)) {
      const ids = [];
      for (const value of merged.projectIds) {
        const id = toPositiveInt(value);
        if (!id) throw validationError({ definition: '视图中的项目无效' });
        if (!projectExists(id)) throw validationError({ definition: '视图中的项目不存在' });
        if (!ids.includes(id)) ids.push(id);
      }
      def.projectIds = ids;
    } else if (merged.projectIds !== undefined && merged.projectIds !== null) {
      throw validationError({ definition: '视图中的项目无效' });
    }

    if (Array.isArray(merged.priorities)) {
      const priorities = [];
      for (const p of merged.priorities) {
        if (!PRIORITIES.includes(p)) throw validationError({ definition: '视图中的优先级无效' });
        if (!priorities.includes(p)) priorities.push(p);
      }
      def.priorities = priorities;
    } else if (merged.priorities !== undefined && merged.priorities !== null) {
      throw validationError({ definition: '视图中的优先级无效' });
    }

    try {
      const due = normalizeDueCondition({
        dueType: merged.dueType,
        dueFrom: merged.dueFrom,
        dueTo: merged.dueTo,
      });
      def.dueType = due.dueType;
      def.dueFrom = due.dueFrom;
      def.dueTo = due.dueTo;
    } catch (err) {
      throw validationError({ definition: err.message });
    }

    if (!['all', 'active', 'completed'].includes(merged.status)) {
      throw validationError({ definition: '视图中的状态无效' });
    }
    def.status = merged.status;
    if (!(merged.sort in SORT_SQL)) throw validationError({ definition: '视图中的排序方式无效' });
    def.sort = merged.sort;

    const nonDefault =
      def.projectIds.length > 0 ||
      def.priorities.length > 0 ||
      def.dueType !== 'any' ||
      def.status !== 'all' ||
      def.sort !== 'created_desc';
    return { def, nonDefault };
  }

  function buildViewWhere(where, params, def, ctx, { forceIncomplete = false } = {}) {
    if (def.projectIds && def.projectIds.length > 0) {
      where.push(`t.project_id IN (${def.projectIds.map(() => '?').join(', ')})`);
      params.push(...def.projectIds);
    }
    if (def.priorities && def.priorities.length > 0) {
      where.push(`t.priority IN (${def.priorities.map(() => '?').join(', ')})`);
      params.push(...def.priorities);
    }
    addDueCondition(where, params, {
      dueType: def.dueType || 'any',
      dueFrom: def.dueFrom || null,
      dueTo: def.dueTo || null,
    }, ctx);
    if (def.status === 'active') where.push('t.completed = 0');
    else if (def.status === 'completed') where.push('t.completed = 1');
    if (forceIncomplete) where.push('t.completed = 0');
  }

  function serializeView(row) {
    let definition;
    try {
      definition = { ...VIEW_DEFAULT_DEFINITION, ...JSON.parse(row.definition) };
    } catch {
      definition = { ...VIEW_DEFAULT_DEFINITION };
    }
    return {
      id: row.id,
      name: row.name,
      definition,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  app.get('/api/views', (req, res) => {
    const rows = db.prepare('SELECT * FROM saved_views ORDER BY id ASC').all();
    res.json({ views: rows.map(serializeView) });
  });

  app.post('/api/views', (req, res) => {
    const body = bodyObject(req);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const fields = {};
    if (!name) fields.name = '请输入视图名称';
    else if (name.length > MAX_VIEW_NAME_LENGTH) fields.name = `视图名称不能超过 ${MAX_VIEW_NAME_LENGTH} 个字符`;
    const existingCount = Number(db.prepare('SELECT COUNT(*) AS count FROM saved_views').get().count);
    if (existingCount >= MAX_VIEWS) fields.name = `最多保存 ${MAX_VIEWS} 个视图`;
    let normalized;
    try {
      normalized = normalizeViewDefinition(body.definition || {});
    } catch (err) {
      fields.definition = err.message;
    }
    if (normalized && !normalized.nonDefault) {
      fields.definition = '请至少设置一个筛选或排序条件';
    }
    if (Object.keys(fields).length) throw validationError(fields);
    const dup = db.prepare('SELECT id FROM saved_views WHERE name = ? COLLATE NOCASE').get(name);
    if (dup) {
      throw new HttpError(409, 'VIEW_NAME_TAKEN', `已存在名为「${name}」的视图`, {
        fields: { name: '已存在同名视图' },
      });
    }
    const now = new Date().toISOString();
    const info = db
      .prepare('INSERT INTO saved_views (name, definition, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(name, JSON.stringify(normalized.def), now, now);
    res.status(201).json({ view: serializeView(db.prepare('SELECT * FROM saved_views WHERE id = ?').get(Number(info.lastInsertRowid))) });
  });

  app.patch('/api/views/:id', (req, res) => {
    const id = parsePathId(req.params.id, '视图不存在');
    const existing = db.prepare('SELECT * FROM saved_views WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'VIEW_NOT_FOUND', '视图不存在');
    const body = bodyObject(req);
    const fields = {};
    let name = existing.name;
    if ('name' in body) {
      name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) fields.name = '请输入视图名称';
      else if (name.length > MAX_VIEW_NAME_LENGTH) fields.name = `视图名称不能超过 ${MAX_VIEW_NAME_LENGTH} 个字符`;
    }
    const dup = db.prepare('SELECT id FROM saved_views WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id);
    if (dup) fields.name = '已存在同名视图';
    let def = serializeView(existing).definition;
    if ('definition' in body) {
      try {
        const normalized = normalizeViewDefinition(body.definition, { existing: def });
        if (!normalized.nonDefault) fields.definition = '请至少设置一个筛选或排序条件';
        else def = normalized.def;
      } catch (err) {
        fields.definition = err.message;
      }
    }
    if (Object.keys(fields).length) {
      if (fields.name && Object.keys(fields).length === 1) {
        throw new HttpError(409, 'VIEW_NAME_TAKEN', fields.name.includes('已存在') ? `已存在名为「${name}」的视图` : fields.name, { fields });
      }
      throw validationError(fields);
    }
    db.prepare('UPDATE saved_views SET name = ?, definition = ?, updated_at = ? WHERE id = ?').run(
      name,
      JSON.stringify(def),
      new Date().toISOString(),
      id
    );
    res.json({ view: serializeView(db.prepare('SELECT * FROM saved_views WHERE id = ?').get(id)) });
  });

  app.delete('/api/views/:id', (req, res) => {
    const id = parsePathId(req.params.id, '视图不存在');
    const existing = db.prepare('SELECT id FROM saved_views WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'VIEW_NOT_FOUND', '视图不存在');
    db.prepare('DELETE FROM saved_views WHERE id = ?').run(id);
    res.json({ deleted: true });
  });

  // ---------- 任务模板 ----------

  function normalizeTemplateInput(body, { existing = null } = {}) {
    const merged = {
      name: existing?.name ?? '',
      title: existing?.title ?? '',
      notes: existing?.notes ?? '',
      projectId: existing?.project_id ?? null,
      priority: existing?.priority ?? 'medium',
      subtasks: existing ? JSON.parse(existing.subtasks_json || '[]') : [],
      ...body,
    };
    const fields = {};
    const name = typeof merged.name === 'string' ? merged.name.trim() : '';
    if (!name) fields.name = '请输入模板名称';
    else if (name.length > MAX_TEMPLATE_NAME_LENGTH) fields.name = `模板名称不能超过 ${MAX_TEMPLATE_NAME_LENGTH} 个字符`;

    let title = typeof merged.title === 'string' ? merged.title.trim() : '';
    if (!title) title = name;
    if (!title) fields.title = '请输入任务标题';
    else if (title.length > MAX_TITLE_LENGTH) fields.title = `任务标题不能超过 ${MAX_TITLE_LENGTH} 个字符`;

    let notes = merged.notes ?? '';
    if (typeof notes !== 'string') fields.notes = '备注必须是文本';
    else {
      notes = notes.trim();
      if (notes.length > MAX_NOTES_LENGTH) fields.notes = `备注不能超过 ${MAX_NOTES_LENGTH} 个字符`;
    }

    const projectId = toPositiveInt(merged.projectId);
    if (!projectId) fields.projectId = '请选择项目';
    else if (!projectExists(projectId)) fields.projectId = '项目不存在';

    if (!PRIORITIES.includes(merged.priority)) fields.priority = '优先级无效';

    const subtasks = [];
    if (!Array.isArray(merged.subtasks)) {
      fields.subtasks = '子任务格式无效';
    } else if (merged.subtasks.length > MAX_SUBTASKS) {
      fields.subtasks = `每个模板最多 ${MAX_SUBTASKS} 个子任务`;
    } else {
      for (const item of merged.subtasks) {
        const rawTitle = typeof item === 'string' ? item : item && typeof item.title === 'string' ? item.title : '';
        const stTitle = rawTitle.trim();
        if (!stTitle) {
          fields.subtasks = '子任务标题不能为空';
          break;
        }
        if (stTitle.length > MAX_SUBTASK_TITLE_LENGTH) {
          fields.subtasks = `子任务标题不能超过 ${MAX_SUBTASK_TITLE_LENGTH} 个字符`;
          break;
        }
        subtasks.push({ title: stTitle });
      }
    }

    if (Object.keys(fields).length) throw validationError(fields);
    return { name, title, notes, projectId, priority: merged.priority, subtasks };
  }

  function serializeTemplate(row) {
    let subtasks = [];
    try {
      subtasks = JSON.parse(row.subtasks_json || '[]');
    } catch {
      subtasks = [];
    }
    const project = db.prepare('SELECT id, name, color FROM projects WHERE id = ?').get(row.project_id);
    return {
      id: row.id,
      name: row.name,
      title: row.title,
      notes: row.notes,
      projectId: row.project_id,
      priority: row.priority,
      subtasks,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastUsedAt: row.last_used_at ?? null,
      project: project || { id: row.project_id, name: '（项目已删除）', color: '#64748b' },
    };
  }

  app.get('/api/templates', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM templates ORDER BY (last_used_at IS NULL) ASC, last_used_at DESC, updated_at DESC, id DESC')
      .all();
    res.json({ templates: rows.map(serializeTemplate) });
  });

  app.post('/api/templates', (req, res) => {
    const body = bodyObject(req);
    const data = normalizeTemplateInput(body);
    const count = Number(db.prepare('SELECT COUNT(*) AS count FROM templates').get().count);
    if (count >= MAX_TEMPLATES) {
      throw validationError({ name: `最多保存 ${MAX_TEMPLATES} 个模板` });
    }
    const dup = db.prepare('SELECT id FROM templates WHERE name = ? COLLATE NOCASE').get(data.name);
    if (dup) {
      throw new HttpError(409, 'TEMPLATE_NAME_TAKEN', `已存在名为「${data.name}」的模板`, {
        fields: { name: '已存在同名模板' },
      });
    }
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO templates (name, title, notes, project_id, priority, subtasks_json, created_at, updated_at, last_used_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(data.name, data.title, data.notes, data.projectId, data.priority, JSON.stringify(data.subtasks), now, now);
    res.status(201).json({ template: serializeTemplate(db.prepare('SELECT * FROM templates WHERE id = ?').get(Number(info.lastInsertRowid))) });
  });

  app.patch('/api/templates/:id', (req, res) => {
    const id = parsePathId(req.params.id, '模板不存在');
    const existing = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'TEMPLATE_NOT_FOUND', '模板不存在');
    const body = bodyObject(req);
    const data = normalizeTemplateInput(body, { existing });
    const dup = db.prepare('SELECT id FROM templates WHERE name = ? COLLATE NOCASE AND id != ?').get(data.name, id);
    if (dup) {
      throw new HttpError(409, 'TEMPLATE_NAME_TAKEN', `已存在名为「${data.name}」的模板`, {
        fields: { name: '已存在同名模板' },
      });
    }
    db.prepare(
      `UPDATE templates SET name = ?, title = ?, notes = ?, project_id = ?, priority = ?, subtasks_json = ?, updated_at = ? WHERE id = ?`
    ).run(data.name, data.title, data.notes, data.projectId, data.priority, JSON.stringify(data.subtasks), new Date().toISOString(), id);
    res.json({ template: serializeTemplate(db.prepare('SELECT * FROM templates WHERE id = ?').get(id)) });
  });

  app.delete('/api/templates/:id', (req, res) => {
    const id = parsePathId(req.params.id, '模板不存在');
    const existing = db.prepare('SELECT id FROM templates WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'TEMPLATE_NOT_FOUND', '模板不存在');
    db.prepare('DELETE FROM templates WHERE id = ?').run(id);
    res.json({ deleted: true });
  });

  app.post('/api/templates/:id/touch', (req, res) => {
    const id = parsePathId(req.params.id, '模板不存在');
    const existing = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'TEMPLATE_NOT_FOUND', '模板不存在');
    db.prepare('UPDATE templates SET last_used_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    res.json({ template: serializeTemplate(db.prepare('SELECT * FROM templates WHERE id = ?').get(id)) });
  });

  // ---------- 提醒中心 ----------

  app.get('/api/reminders', (req, res) => {
    res.json(listNotifications());
  });

  app.post('/api/reminders/poll', (req, res) => {
    const body = bodyObject(req);
    const now = body.now;
    if (!isValidLocalDateTime(now)) throw validationError({ now: '当前时间格式无效' });
    transaction(() => {
      const pending = db
        .prepare(
          `SELECT r.*, t.completed AS task_completed
           FROM reminders r JOIN tasks t ON t.id = r.task_id
           WHERE r.status = 'pending' AND r.scheduled_for <= ?
           ORDER BY r.scheduled_for ASC, r.id ASC`
        )
        .all(now);
      const firedAt = new Date().toISOString();
      for (const row of pending) {
        if (row.task_completed) {
          db.prepare("UPDATE reminders SET status = 'cancelled' WHERE id = ?").run(row.id);
          continue;
        }
        const diff = diffLocalMinutes(now, row.scheduled_for);
        if (diff > 1440) {
          db.prepare("UPDATE reminders SET status = 'cancelled' WHERE id = ?").run(row.id);
          continue;
        }
        db.prepare(
          "UPDATE reminders SET status = 'fired', fired_at = ?, missed = ? WHERE id = ?"
        ).run(firedAt, diff > 1 ? 1 : 0, row.id);
      }
    });
    res.json(listNotifications());
  });

  app.post('/api/reminders/read-all', (req, res) => {
    db.prepare("UPDATE reminders SET status = 'read', read_at = ? WHERE status = 'fired'").run(new Date().toISOString());
    res.json(listNotifications());
  });

  app.post('/api/reminders/:id/read', (req, res) => {
    const id = parsePathId(req.params.id, '提醒不存在');
    const row = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'REMINDER_NOT_FOUND', '提醒不存在');
    if (row.status === 'fired') {
      db.prepare("UPDATE reminders SET status = 'read', read_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    }
    res.json(listNotifications());
  });

  app.post('/api/reminders/:id/snooze', (req, res) => {
    const id = parsePathId(req.params.id, '提醒不存在');
    const body = bodyObject(req);
    const row = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'REMINDER_NOT_FOUND', '提醒不存在');
    if (!['fired', 'read'].includes(row.status)) {
      throw validationError({ reminder: '该提醒当前无法稍后提醒' });
    }
    const until = body.until;
    if (!isValidLocalDateTime(until)) throw validationError({ until: '稍后提醒时间格式无效' });
    const now = isValidLocalDateTime(body.now) ? body.now : localNowString();
    if (until <= now) throw validationError({ until: '稍后提醒时间必须晚于当前时间' });
    const task = findTaskRaw(row.task_id);
    if (!task) throw new HttpError(404, 'TASK_NOT_FOUND', '任务不存在');
    if (task.completed) throw validationError({ reminder: '任务已完成，无需稍后提醒' });
    transaction(() => {
      db.prepare("UPDATE reminders SET status = 'read', read_at = ? WHERE id = ?").run(new Date().toISOString(), id);
      db.prepare(
        "INSERT INTO reminders (task_id, scheduled_for, kind, status, missed, created_at) VALUES (?, ?, 'snooze', 'pending', 0, ?)"
      ).run(row.task_id, until, new Date().toISOString());
    });
    res.json({ ...listNotifications(), snoozedUntil: until });
  });

  // ---------- 导出 / 导入 / CSV ----------

  function buildBackup() {
    const projects = db
      .prepare('SELECT id, name, color, created_at FROM projects ORDER BY id ASC')
      .all()
      .map((p) => ({ id: p.id, name: p.name, color: p.color, createdAt: p.created_at }));
    const tasks = db
      .prepare('SELECT * FROM tasks ORDER BY id ASC')
      .all()
      .map((t) => ({
        id: t.id,
        title: t.title,
        notes: t.notes,
        projectId: t.project_id,
        priority: t.priority,
        dueDate: t.due_date ?? null,
        dueTime: t.due_time ?? null,
        completed: Boolean(t.completed),
        completedAt: t.completed_at ?? null,
        recurrence: parseRecurrence(t.recurrence_json),
        seriesId: t.series_id ?? null,
        generatedFromId: t.generated_from_id ?? null,
        reminderOffset: t.reminder_offset ?? null,
        pristine: Boolean(t.pristine),
        createdAt: t.created_at,
        updatedAt: t.updated_at,
        subtasks: db
          .prepare('SELECT title, completed, position FROM subtasks WHERE task_id = ? ORDER BY position ASC, id ASC')
          .all(t.id)
          .map((st) => ({ title: st.title, completed: Boolean(st.completed), position: st.position })),
      }));
    const savedViews = db
      .prepare('SELECT name, definition FROM saved_views ORDER BY id ASC')
      .all()
      .map((v) => ({ name: v.name, definition: serializeView({ ...v, created_at: '', updated_at: '' }).definition }));
    const templates = db
      .prepare('SELECT * FROM templates ORDER BY id ASC')
      .all()
      .map((t) => ({
        name: t.name,
        title: t.title,
        notes: t.notes,
        projectId: t.project_id,
        priority: t.priority,
        subtasks: JSON.parse(t.subtasks_json || '[]'),
        createdAt: t.created_at,
        updatedAt: t.updated_at,
        lastUsedAt: t.last_used_at ?? null,
      }));
    return {
      app: 'taskflow',
      schemaVersion: SCHEMA_VERSION,
      appVersion: '2.0.0',
      exportedAt: new Date().toISOString(),
      data: { projects, tasks, savedViews, templates },
    };
  }

  app.get('/api/backup', (req, res) => {
    res.json(buildBackup());
  });

  app.post('/api/import', (req, res) => {
    const body = bodyObject(req);
    const invalid = (message) => new HttpError(400, 'INVALID_BACKUP', message);
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > 5 * 1024 * 1024) {
      throw invalid('备份文件不能超过 5 MB');
    }
    if (body.app !== 'taskflow') throw invalid('不是有效的 TaskFlow 备份文件');
    if (!Number.isInteger(body.schemaVersion) || body.schemaVersion < 1) throw invalid('备份版本无效');
    if (body.schemaVersion > SCHEMA_VERSION) throw invalid('备份版本过高，请升级应用后再导入');
    const data = body.data;
    if (!isPlainObject(data)) throw invalid('备份数据缺失');
    if (!Array.isArray(data.projects) || data.projects.length === 0) throw invalid('备份中缺少项目数据');

    const nowIso = new Date().toISOString();
    const projects = [];
    const projectIds = new Set();
    const projectNames = new Set();
    for (const raw of data.projects) {
      if (!isPlainObject(raw)) throw invalid('项目数据格式无效');
      const id = toPositiveInt(raw.id);
      const name = typeof raw.name === 'string' ? raw.name.trim() : '';
      if (!id || projectIds.has(id)) throw invalid('备份中存在无效或重复的项目 ID');
      if (!name || name.length > MAX_PROJECT_NAME_LENGTH) throw invalid('备份中存在无效的项目名称');
      if (projectNames.has(name.toLowerCase())) throw invalid('备份中存在重复的项目名称');
      const color = typeof raw.color === 'string' && HEX_COLOR.test(raw.color) ? raw.color.toLowerCase() : '#4f6ef7';
      projectIds.add(id);
      projectNames.add(name.toLowerCase());
      projects.push({ id, name, color, createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso });
    }

    const tasks = [];
    const taskIds = new Set();
    if (data.tasks !== undefined && !Array.isArray(data.tasks)) throw invalid('任务数据格式无效');
    for (const raw of data.tasks || []) {
      if (!isPlainObject(raw)) throw invalid('任务数据格式无效');
      const id = toPositiveInt(raw.id);
      if (!id || taskIds.has(id)) throw invalid('备份中存在无效或重复的任务 ID');
      const title = typeof raw.title === 'string' ? raw.title.trim() : '';
      if (!title || title.length > MAX_TITLE_LENGTH) throw invalid(`任务「${title || id}」的标题无效`);
      const notes = typeof raw.notes === 'string' ? raw.notes : '';
      if (notes.length > MAX_NOTES_LENGTH) throw invalid(`任务「${title}」的备注超过长度限制`);
      const projectId = toPositiveInt(raw.projectId);
      if (!projectId || !projectIds.has(projectId)) throw invalid(`任务「${title}」引用了不存在的项目`);
      const priority = raw.priority === undefined ? 'medium' : raw.priority;
      if (!PRIORITIES.includes(priority)) throw invalid(`任务「${title}」的优先级无效`);
      const dueDate = raw.dueDate === undefined || raw.dueDate === '' ? null : raw.dueDate;
      if (dueDate !== null && !isValidDateString(dueDate)) throw invalid(`任务「${title}」的截止日期无效`);
      const dueTime = raw.dueTime === undefined || raw.dueTime === '' ? null : raw.dueTime;
      if (dueTime !== null && !isValidTimeString(dueTime)) throw invalid(`任务「${title}」的截止时间无效`);
      if (dueTime && !dueDate) throw invalid(`任务「${title}」设置了时间但没有截止日期`);
      const completed = raw.completed === true || raw.completed === 1;
      let recurrence = null;
      if (raw.recurrence !== undefined && raw.recurrence !== null) {
        const parsed = normalizeRecurrence(raw.recurrence, dueDate);
        if (parsed.error) throw invalid(`任务「${title}」的重复规则无效：${parsed.error}`);
        recurrence = parsed.value;
      }
      if (recurrence && !dueDate) throw invalid(`任务「${title}」是重复任务但没有截止日期`);
      let reminderOffset = raw.reminderOffset === undefined ? null : raw.reminderOffset;
      if (reminderOffset !== null) {
        if (!Number.isInteger(reminderOffset) || reminderOffset < 0 || reminderOffset > MAX_REMINDER_OFFSET) {
          throw invalid(`任务「${title}」的提醒设置无效`);
        }
        if (!dueDate) throw invalid(`任务「${title}」设置了提醒但没有截止日期`);
      }
      const subtasksRaw = raw.subtasks === undefined ? [] : raw.subtasks;
      if (!Array.isArray(subtasksRaw) || subtasksRaw.length > MAX_SUBTASKS) {
        throw invalid(`任务「${title}」的子任务数量超过限制`);
      }
      const subtasks = subtasksRaw.map((st, index) => {
        if (!isPlainObject(st)) throw invalid(`任务「${title}」的子任务格式无效`);
        const stTitle = typeof st.title === 'string' ? st.title.trim() : '';
        if (!stTitle || stTitle.length > MAX_SUBTASK_TITLE_LENGTH) {
          throw invalid(`任务「${title}」的子任务标题无效`);
        }
        return {
          title: stTitle,
          completed: st.completed === true || st.completed === 1,
          position: Number.isInteger(st.position) ? st.position : index,
        };
      });
      taskIds.add(id);
      tasks.push({
        id,
        title,
        notes,
        projectId,
        priority,
        dueDate,
        dueTime,
        completed,
        completedAt: completed && typeof raw.completedAt === 'string' ? raw.completedAt : null,
        recurrence,
        seriesId: typeof raw.seriesId === 'string' && raw.seriesId ? raw.seriesId : recurrence ? crypto.randomUUID() : null,
        generatedFromId: toPositiveInt(raw.generatedFromId),
        reminderOffset,
        pristine: raw.pristine === true || raw.pristine === 1,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
        subtasks,
      });
    }

    const savedViewsRaw = data.savedViews === undefined ? [] : data.savedViews;
    if (!Array.isArray(savedViewsRaw) || savedViewsRaw.length > MAX_VIEWS) throw invalid('备份中的视图数量超过限制');
    const views = [];
    const viewNames = new Set();
    for (const raw of savedViewsRaw) {
      if (!isPlainObject(raw)) throw invalid('视图数据格式无效');
      const name = typeof raw.name === 'string' ? raw.name.trim() : '';
      if (!name || name.length > MAX_VIEW_NAME_LENGTH || viewNames.has(name.toLowerCase())) throw invalid('备份中存在无效或重复的视图名称');
      let normalized;
      try {
        normalized = normalizeViewDefinition(raw.definition || {});
      } catch (err) {
        throw invalid(`视图「${name}」的定义无效：${err.message}`);
      }
      if (!normalized.nonDefault) throw invalid(`视图「${name}」缺少筛选条件`);
      viewNames.add(name.toLowerCase());
      views.push({ name, definition: normalized.def });
    }

    const templatesRaw = data.templates === undefined ? [] : data.templates;
    if (!Array.isArray(templatesRaw) || templatesRaw.length > MAX_TEMPLATES) throw invalid('备份中的模板数量超过限制');
    const templates = [];
    const templateNames = new Set();
    for (const raw of templatesRaw) {
      if (!isPlainObject(raw)) throw invalid('模板数据格式无效');
      const name = typeof raw.name === 'string' ? raw.name.trim() : '';
      if (!name || name.length > MAX_TEMPLATE_NAME_LENGTH || templateNames.has(name.toLowerCase())) throw invalid('备份中存在无效或重复的模板名称');
      const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : name;
      if (title.length > MAX_TITLE_LENGTH) throw invalid(`模板「${name}」的任务标题超过长度限制`);
      const notes = typeof raw.notes === 'string' ? raw.notes : '';
      if (notes.length > MAX_NOTES_LENGTH) throw invalid(`模板「${name}」的备注超过长度限制`);
      const projectId = toPositiveInt(raw.projectId);
      if (!projectId || !projectIds.has(projectId)) throw invalid(`模板「${name}」引用了不存在的项目`);
      if (!PRIORITIES.includes(raw.priority)) throw invalid(`模板「${name}」的优先级无效`);
      const subtasksRaw2 = raw.subtasks === undefined ? [] : raw.subtasks;
      if (!Array.isArray(subtasksRaw2) || subtasksRaw2.length > MAX_SUBTASKS) throw invalid(`模板「${name}」的子任务数量超过限制`);
      const subtasks = subtasksRaw2.map((item) => {
        const stTitle = typeof item === 'string' ? item.trim() : item && typeof item.title === 'string' ? item.title.trim() : '';
        if (!stTitle || stTitle.length > MAX_SUBTASK_TITLE_LENGTH) throw invalid(`模板「${name}」的子任务标题无效`);
        return { title: stTitle };
      });
      templateNames.add(name.toLowerCase());
      templates.push({
        name,
        title,
        notes,
        projectId,
        priority: raw.priority,
        subtasks,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
        lastUsedAt: typeof raw.lastUsedAt === 'string' ? raw.lastUsedAt : null,
      });
    }

    const bodyNow = parseOptionalNowLocal(body.nowLocal);

    transaction(() => {
      db.exec('DELETE FROM reminders; DELETE FROM subtasks; DELETE FROM tasks; DELETE FROM saved_views; DELETE FROM templates; DELETE FROM undo_operations; DELETE FROM projects;');
      const insertProject = db.prepare('INSERT INTO projects (id, name, color, created_at) VALUES (?, ?, ?, ?)');
      for (const p of projects) insertProject.run(p.id, p.name, p.color, p.createdAt);

      let subtaskCount = 0;
      const insertTask = db.prepare(
        `INSERT INTO tasks
          (id, title, notes, project_id, priority, due_date, due_time, completed, completed_at,
           recurrence_json, series_id, generated_from_id, reminder_offset, pristine, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertSubtask = db.prepare(
        'INSERT INTO subtasks (task_id, title, completed, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const t of tasks) {
        insertTask.run(
          t.id,
          t.title,
          t.notes,
          t.projectId,
          t.priority,
          t.dueDate,
          t.dueTime,
          t.completed ? 1 : 0,
          t.completedAt,
          t.recurrence ? JSON.stringify(t.recurrence) : null,
          t.seriesId,
          t.generatedFromId,
          t.reminderOffset,
          t.pristine ? 1 : 0,
          t.createdAt,
          t.updatedAt
        );
        t.subtasks.forEach((st, index) => {
          insertSubtask.run(t.id, st.title, st.completed ? 1 : 0, st.position ?? index, t.createdAt, t.updatedAt);
          subtaskCount += 1;
        });
      }

      const insertView = db.prepare('INSERT INTO saved_views (name, definition, created_at, updated_at) VALUES (?, ?, ?, ?)');
      for (const v of views) insertView.run(v.name, JSON.stringify(v.definition), nowIso, nowIso);

      const insertTemplate = db.prepare(
        `INSERT INTO templates (name, title, notes, project_id, priority, subtasks_json, created_at, updated_at, last_used_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const t of templates) {
        insertTemplate.run(t.name, t.title, t.notes, t.projectId, t.priority, JSON.stringify(t.subtasks), t.createdAt, t.updatedAt, t.lastUsedAt);
      }

      for (const t of tasks) syncBaseReminder(t.id, { nowLocal: bodyNow });
    });

    res.json({
      imported: { projects: projects.length, tasks: tasks.length, subtasks: tasks.reduce((sum, t) => sum + t.subtasks.length, 0), savedViews: views.length, templates: templates.length },
    });
  });

  function csvEscape(value) {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  }

  app.get('/api/export/csv', (req, res) => {
    const rows = db
      .prepare(
        `${TASK_SELECT} ORDER BY t.id ASC`
      )
      .all()
      .map((row) => {
        const task = serializeTask(row);
        const subtasks = task.subtasks
          .map((st) => `${st.completed ? '[x]' : '[ ]'} ${st.title}`)
          .join('；');
        return [
          task.title,
          task.notes,
          task.project.name,
          { high: '高', medium: '中', low: '低' }[task.priority] || task.priority,
          task.completed ? '已完成' : '进行中',
          task.dueDate || '',
          task.dueTime || '',
          recurrenceLabel(task.recurrence),
          subtasks,
          task.createdAt || '',
          task.completedAt || '',
        ].map(csvEscape).join(',');
      });
    const header = ['任务标题', '备注', '项目', '优先级', '状态', '截止日期', '截止时间', '重复规则', '子任务摘要', '创建时间', '完成时间'].join(',');
    const csv = `\uFEFF${[header, ...rows].join('\r\n')}\r\n`;
    res.json({
      filename: `taskflow-tasks-${cleanFilenameDate()}.csv`,
      csv,
      count: rows.length,
    });
  });

  // ---------- 静态资源与兜底 ----------

  app.use('/api', (req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
  });

  if (publicDir) {
    app.use(express.static(publicDir));
  }

  // 统一错误处理
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof HttpError) {
      return res.status(err.status).json({
        error: { code: err.code, message: err.message, ...err.extra },
      });
    }
    if (err && err.type === 'entity.parse.failed') {
      return res
        .status(400)
        .json({ error: { code: 'INVALID_JSON', message: '请求体不是有效的 JSON' } });
    }
    if (err && err.type === 'entity.too.large') {
      return res
        .status(413)
        .json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '请求体过大' } });
    }

    console.error('[server] 未处理的错误:', err);
    return res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: '服务器内部错误，请稍后重试' } });
  });

  return app;
}
