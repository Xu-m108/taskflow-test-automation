import express from 'express';
import path from 'node:path';

export const PRIORITIES = ['low', 'medium', 'high'];
const MAX_TITLE_LENGTH = 100;
const MAX_NOTES_LENGTH = 1000;
const MAX_PROJECT_NAME_LENGTH = 30;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const SORT_SQL = {
  created_desc: 't.completed ASC, t.created_at DESC, t.id DESC',
  due_asc:
    't.completed ASC, CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END ASC, t.due_date ASC, t.id DESC',
  priority_desc:
    "t.completed ASC, CASE t.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, t.id DESC",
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

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 9999) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  );
}

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function bodyObject(req) {
  const body = req.body;
  if (body === undefined) return {};
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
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

const TASK_SELECT = `
  SELECT t.id, t.title, t.notes, t.project_id, t.priority, t.due_date,
         t.completed, t.completed_at, t.created_at, t.updated_at,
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

function serializeTask(row) {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    projectId: row.project_id,
    priority: row.priority,
    dueDate: row.due_date ?? null,
    completed: Boolean(row.completed),
    completedAt: row.completed_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    project: {
      id: row.project_id,
      name: row.project_name,
      color: row.project_color,
    },
  };
}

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

export function createApp({ db, publicDir = null }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // ---------- 数据访问辅助 ----------

  const findProject = (id) =>
    db.prepare(`${PROJECT_SELECT} WHERE p.id = ? GROUP BY p.id`).get(id);

  const projectExists = (id) =>
    Boolean(db.prepare('SELECT 1 AS ok FROM projects WHERE id = ?').get(id));

  const findTask = (id) => db.prepare(`${TASK_SELECT} WHERE t.id = ?`).get(id);

  function requireProject(id) {
    const project = findProject(id);
    if (!project) throw new HttpError(404, 'PROJECT_NOT_FOUND', '项目不存在');
    return project;
  }

  function requireTask(id) {
    const task = findTask(id);
    if (!task) throw new HttpError(404, 'TASK_NOT_FOUND', '任务不存在');
    return task;
  }

  function parsePathId(raw, notFoundMessage) {
    const id = toPositiveInt(raw);
    if (!id) throw new HttpError(404, 'NOT_FOUND', notFoundMessage);
    return id;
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

  // ---------- 健康检查 ----------

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  // ---------- 项目 ----------

  app.get('/api/projects', (req, res) => {
    const rows = db
      .prepare(`${PROJECT_SELECT} GROUP BY p.id ORDER BY p.id ASC`)
      .all();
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
    const force = req.query.force === 'true' || req.query.force === '1';
    if (taskCount > 0 && !force) {
      throw new HttpError(
        409,
        'PROJECT_NOT_EMPTY',
        `该项目下还有 ${taskCount} 个任务，请确认后再删除`,
        { taskCount }
      );
    }

    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    res.json({ deleted: true, deletedTasks: taskCount });
  });

  // ---------- 统计 ----------

  app.get('/api/stats', (req, res) => {
    const rawProjectId = queryString(req.query, 'projectId');
    let projectId = null;
    if (rawProjectId !== undefined && rawProjectId !== '') {
      projectId = toPositiveInt(rawProjectId);
      if (!projectId) throw new HttpError(400, 'VALIDATION_ERROR', '项目 ID 无效');
      requireProject(projectId);
    }

    // 默认使用服务器本地日期；前端会传入浏览器本地日期，避免跨时区部署时“逾期”口径不一致
    let today = localDateString();
    const rawToday = queryString(req.query, 'today');
    if (rawToday !== undefined && rawToday !== '') {
      if (!isValidDateString(rawToday)) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'today 参数无效');
      }
      today = rawToday;
    }

    const where = projectId ? 'WHERE project_id = ?' : '';
    const params = projectId ? [today, today, projectId] : [today, today];
    const row = db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END), 0) AS active,
           COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed,
           COALESCE(SUM(CASE WHEN completed = 0 AND due_date IS NOT NULL AND due_date < ? THEN 1 ELSE 0 END), 0) AS overdue,
           COALESCE(SUM(CASE WHEN completed = 0 AND due_date = ? THEN 1 ELSE 0 END), 0) AS due_today
         FROM tasks ${where}`
      )
      .get(...params);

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

  // ---------- 任务 ----------

  app.get('/api/tasks', (req, res) => {
    const status = queryString(req.query, 'status') ?? 'all';
    const priority = queryString(req.query, 'priority');
    const rawProjectId = queryString(req.query, 'projectId');
    const rawQ = queryString(req.query, 'q');
    const sort = queryString(req.query, 'sort') ?? 'created_desc';

    if (!['all', 'active', 'completed'].includes(status)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'status 参数无效');
    }
    if (priority !== undefined && priority !== '' && !PRIORITIES.includes(priority)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'priority 参数无效');
    }
    if (!(sort in SORT_SQL)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'sort 参数无效');
    }

    const where = [];
    const params = [];

    if (status === 'active') where.push('t.completed = 0');
    if (status === 'completed') where.push('t.completed = 1');

    if (priority) {
      where.push('t.priority = ?');
      params.push(priority);
    }

    if (rawProjectId !== undefined && rawProjectId !== '') {
      const projectId = toPositiveInt(rawProjectId);
      if (!projectId) throw new HttpError(400, 'VALIDATION_ERROR', '项目 ID 无效');
      requireProject(projectId);
      where.push('t.project_id = ?');
      params.push(projectId);
    }

    if (rawQ !== undefined && rawQ.trim() !== '') {
      const q = rawQ.trim();
      if (q.length > 100) throw new HttpError(400, 'VALIDATION_ERROR', '搜索关键词过长');
      const like = `%${escapeLike(q)}%`;
      where.push("(t.title LIKE ? ESCAPE '\\' OR t.notes LIKE ? ESCAPE '\\')");
      params.push(like, like);
    }

    const sql = `${TASK_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${SORT_SQL[sort]}`;
    const tasks = db
      .prepare(sql)
      .all(...params)
      .map(serializeTask);

    res.json({ tasks, count: tasks.length });
  });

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

    if (body.projectId === undefined || body.projectId === null || body.projectId === '') {
      fields.projectId = '请选择项目';
    } else {
      const projectId = toPositiveInt(body.projectId);
      if (!projectId) fields.projectId = '项目无效';
      else if (!projectExists(projectId)) fields.projectId = '项目不存在';
      else out.projectId = projectId;
    }

    if (Object.keys(fields).length) throw validationError(fields);

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO tasks (title, notes, project_id, priority, due_date, completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(out.title, out.notes, out.projectId, out.priority, out.dueDate, now, now);

    res.status(201).json({ task: serializeTask(findTask(Number(info.lastInsertRowid))) });
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const id = parsePathId(req.params.id, '任务不存在');
    const existing = requireTask(id);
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

    if ('dueDate' in body) {
      if (body.dueDate === null || body.dueDate === '') updates.dueDate = null;
      else if (!isValidDateString(body.dueDate)) fields.dueDate = '截止日期格式无效';
      else updates.dueDate = body.dueDate;
    }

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

    if (Object.keys(fields).length) throw validationError(fields);

    const now = new Date().toISOString();
    const next = {
      title: updates.title ?? existing.title,
      notes: updates.notes ?? existing.notes,
      projectId: updates.projectId ?? existing.project_id,
      priority: updates.priority ?? existing.priority,
      dueDate: updates.dueDate !== undefined ? updates.dueDate : (existing.due_date ?? null),
      completed: updates.completed ?? existing.completed,
      completedAt: existing.completed_at ?? null,
    };

    if ('completed' in updates) {
      if (updates.completed === 1) {
        next.completedAt = existing.completed ? existing.completed_at : now;
      } else {
        next.completedAt = null;
      }
    }

    db.prepare(
      `UPDATE tasks
       SET title = ?, notes = ?, project_id = ?, priority = ?, due_date = ?,
           completed = ?, completed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      next.title,
      next.notes,
      next.projectId,
      next.priority,
      next.dueDate,
      next.completed,
      next.completedAt,
      now,
      id
    );

    res.json({ task: serializeTask(findTask(id)) });
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const id = parsePathId(req.params.id, '任务不存在');
    requireTask(id);
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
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

    const info = projectId
      ? db.prepare('DELETE FROM tasks WHERE completed = 1 AND project_id = ?').run(projectId)
      : db.prepare('DELETE FROM tasks WHERE completed = 1').run();

    res.json({ deleted: Number(info.changes) });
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
