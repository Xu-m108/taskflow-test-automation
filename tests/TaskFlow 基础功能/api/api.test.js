import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { openDatabase } from '../../../server/db.js';
import { createApp } from '../../../server/app.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function localDate(offset = 0) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

async function setup(t) {
  const db = openDatabase(':memory:');
  const app = createApp({ db });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  async function api(path, { method = 'GET', body, rawBody, headers = {} } = {}) {
    const init = { method, headers: { ...headers } };
    if (rawBody !== undefined) {
      init.body = rawBody;
      if (!init.headers['Content-Type']) init.headers['Content-Type'] = 'application/json';
    } else if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${base}/api${path}`, init);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data, headers: res.headers };
  }

  async function createTask(body) {
    const res = await api('/tasks', {
      method: 'POST',
      body: { title: '测试任务', projectId: 1, ...body },
    });
    assert.equal(res.status, 201, `创建任务失败: ${JSON.stringify(res.data)}`);
    return res.data.task;
  }

  return { api, createTask, db };
}

test('[smoke][regression] 健康检查与默认项目', async (t) => {
  const { api } = await setup(t);

  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const projects = await api('/projects');
  assert.equal(projects.status, 200);
  assert.deepEqual(
    projects.data.projects.map((p) => [p.id, p.name, p.color, p.taskCount, p.activeCount]),
    [
      [1, '工作', '#4f6ef7', 0, 0],
      [2, '个人', '#10b981', 0, 0],
      [3, '学习', '#f59e0b', 0, 0],
    ]
  );

  const stats = await api('/stats');
  assert.equal(stats.status, 200);
  assert.deepEqual(stats.data, {
    total: 0,
    active: 0,
    completed: 0,
    overdue: 0,
    dueToday: 0,
    completionRate: 0,
  });
});

test('[smoke][regression] 创建任务：字段校验、裁剪与默认值', async (t) => {
  const { api } = await setup(t);

  // 一次性触发所有字段错误
  let res = await api('/tasks', {
    method: 'POST',
    body: {
      title: '   ',
      notes: 123,
      priority: 'urgent',
      dueDate: '2026-02-30',
      projectId: 999,
    },
  });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.code, 'VALIDATION_ERROR');
  assert.deepEqual(Object.keys(res.data.error.fields).sort(), [
    'dueDate',
    'notes',
    'priority',
    'projectId',
    'title',
  ]);

  res = await api('/tasks', { method: 'POST', body: {} });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.message, '请输入任务标题');

  // 合法请求：标题与备注裁剪，返回带项目信息的任务
  res = await api('/tasks', {
    method: 'POST',
    body: {
      title: '  写周报  ',
      notes: '  整理内容  ',
      projectId: 1,
      priority: 'high',
      dueDate: '2026-12-31',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.task.title, '写周报');
  assert.equal(res.data.task.notes, '整理内容');
  assert.equal(res.data.task.priority, 'high');
  assert.equal(res.data.task.dueDate, '2026-12-31');
  assert.equal(res.data.task.completed, false);
  assert.equal(res.data.task.completedAt, null);
  assert.deepEqual(res.data.task.project, { id: 1, name: '工作', color: '#4f6ef7' });

  // 默认值
  res = await api('/tasks', { method: 'POST', body: { title: '仅标题', projectId: 2 } });
  assert.equal(res.status, 201);
  assert.equal(res.data.task.priority, 'medium');
  assert.equal(res.data.task.notes, '');
  assert.equal(res.data.task.dueDate, null);

  // 超长标题与超长备注
  res = await api('/tasks', {
    method: 'POST',
    body: { title: '题'.repeat(101), notes: '注'.repeat(1001), projectId: 1 },
  });
  assert.equal(res.status, 400);
  assert.match(res.data.error.fields.title, /100/);
  assert.match(res.data.error.fields.notes, /1000/);
});

test('[smoke][regression] 任务查询：筛选、项目、搜索与排序', async (t) => {
  const { api, createTask } = await setup(t);

  await createTask({
    title: '写季度总结',
    notes: '包含预算关键词',
    projectId: 1,
    priority: 'medium',
    dueDate: localDate(0),
  });
  await createTask({ title: '预约牙医', projectId: 1, priority: 'high', dueDate: localDate(1) });
  await createTask({ title: '整理书架', projectId: 2, priority: 'high', dueDate: null });
  const archived = await createTask({
    title: '已归档的任务',
    projectId: 2,
    priority: 'medium',
    dueDate: localDate(-1),
  });
  await api(`/tasks/${archived.id}`, { method: 'PATCH', body: { completed: true } });

  const titles = (res) => res.data.tasks.map((task) => task.title);

  // 默认：未完成在前，同组内最新创建在前
  let res = await api('/tasks');
  assert.equal(res.status, 200);
  assert.deepEqual(titles(res), ['整理书架', '预约牙医', '写季度总结', '已归档的任务']);

  res = await api('/tasks?status=active&priority=high');
  assert.deepEqual(titles(res), ['整理书架', '预约牙医']);

  res = await api('/tasks?status=completed');
  assert.deepEqual(titles(res), ['已归档的任务']);

  res = await api('/tasks?projectId=2');
  assert.deepEqual(titles(res), ['整理书架', '已归档的任务']);
  assert.equal(res.data.count, 2);

  res = await api('/tasks?sort=due_asc');
  assert.deepEqual(titles(res), ['写季度总结', '预约牙医', '整理书架', '已归档的任务']);

  res = await api('/tasks?sort=priority_desc');
  assert.deepEqual(titles(res), ['整理书架', '预约牙医', '写季度总结', '已归档的任务']);

  res = await api(`/tasks?q=${encodeURIComponent('预算')}`);
  assert.deepEqual(titles(res), ['写季度总结']);

  res = await api(`/tasks?q=${encodeURIComponent('牙医')}`);
  assert.deepEqual(titles(res), ['预约牙医']);

  // 非法查询参数
  for (const query of ['status=done', 'priority=urgent', 'sort=bad', 'projectId=abc']) {
    res = await api(`/tasks?${query}`);
    assert.equal(res.status, 400, query);
    assert.equal(res.data.error.code, 'VALIDATION_ERROR');
  }
  res = await api('/tasks?projectId=999');
  assert.equal(res.status, 404);
  assert.equal(res.data.error.code, 'PROJECT_NOT_FOUND');
});

test('[regression] 搜索会把 LIKE 通配符当作普通字符', async (t) => {
  const { api, createTask } = await setup(t);

  await createTask({ title: '进度 100% 完成', projectId: 1 });
  await createTask({ title: '普通任务_一', projectId: 1 });
  await createTask({ title: '普通任务X一', projectId: 1 });
  await createTask({ title: '含\\反斜杠', projectId: 1 });

  const search = async (q) =>
    (await api(`/tasks?q=${encodeURIComponent(q)}`)).data.tasks.map((task) => task.title);

  assert.deepEqual(await search('100%'), ['进度 100% 完成']);
  assert.deepEqual(await search('%'), ['进度 100% 完成']);
  assert.deepEqual(await search('_'), ['普通任务_一']);
  assert.deepEqual(await search('\\'), ['含\\反斜杠']);
});

test('[regression] 更新任务：完成状态、字段修改与错误处理', async (t) => {
  const { api, createTask } = await setup(t);
  const task = await createTask({ title: '原始标题', projectId: 1, priority: 'low' });

  // 标记完成：写入 completedAt
  let res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { completed: true } });
  assert.equal(res.status, 200);
  assert.equal(res.data.task.completed, true);
  assert.ok(res.data.task.completedAt);
  const firstCompletedAt = res.data.task.completedAt;

  // 重复标记完成：保留原 completedAt，同时更新其他字段
  res = await api(`/tasks/${task.id}`, {
    method: 'PATCH',
    body: { completed: true, title: '新标题', notes: '新备注', priority: 'high', projectId: 2 },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.task.completedAt, firstCompletedAt);
  assert.equal(res.data.task.title, '新标题');
  assert.equal(res.data.task.notes, '新备注');
  assert.equal(res.data.task.priority, 'high');
  assert.equal(res.data.task.projectId, 2);
  assert.equal(res.data.task.project.name, '个人');

  // 取消完成：清空 completedAt；dueDate 可通过 null 清除
  res = await api(`/tasks/${task.id}`, {
    method: 'PATCH',
    body: { completed: false, dueDate: '2026-12-31' },
  });
  assert.equal(res.data.task.completed, false);
  assert.equal(res.data.task.completedAt, null);
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { dueDate: null } });
  assert.equal(res.data.task.dueDate, null);

  // 校验错误
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { completed: 'yes' } });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.fields.completed, '完成状态无效');

  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { projectId: 999 } });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.fields.projectId, '项目不存在');

  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { dueDate: '2026-13-01' } });
  assert.equal(res.status, 400);
  assert.ok(res.data.error.fields.dueDate);

  // 不存在的任务
  res = await api('/tasks/99999', { method: 'PATCH', body: { title: 'x' } });
  assert.equal(res.status, 404);
  assert.equal(res.data.error.code, 'TASK_NOT_FOUND');
  res = await api('/tasks/abc', { method: 'DELETE' });
  assert.equal(res.status, 404);
});

test('[regression] 删除任务与清除已完成（可按项目限定）', async (t) => {
  const { api, createTask } = await setup(t);
  const task1 = await createTask({ title: '任务一', projectId: 1 });
  const task2 = await createTask({ title: '任务二', projectId: 1 });
  const task3 = await createTask({ title: '任务三', projectId: 2 });

  let res = await api(`/tasks/${task1.id}`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal(res.data, null);
  res = await api(`/tasks/${task1.id}`, { method: 'DELETE' });
  assert.equal(res.status, 404);

  await api(`/tasks/${task2.id}`, { method: 'PATCH', body: { completed: true } });
  await api(`/tasks/${task3.id}`, { method: 'PATCH', body: { completed: true } });

  // 只清除项目 1 的已完成任务
  res = await api('/tasks/clear-completed', { method: 'POST', body: { projectId: 1 } });
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { deleted: 1 });

  res = await api('/tasks?status=completed');
  assert.deepEqual(res.data.tasks.map((task) => task.title), ['任务三']);

  // 清除剩余所有已完成任务
  res = await api('/tasks/clear-completed', { method: 'POST' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { deleted: 1 });

  res = await api('/tasks');
  assert.equal(res.data.count, 0);

  res = await api('/tasks/clear-completed', { method: 'POST', body: { projectId: 999 } });
  assert.equal(res.status, 404);
});

test('[regression] 项目管理：创建、重名校验、编辑与删除约束', async (t) => {
  const { api, createTask } = await setup(t);

  // 创建：名称裁剪、颜色规范化为小写
  let res = await api('/projects', {
    method: 'POST',
    body: { name: '  市场推广  ', color: '#EC4899' },
  });
  assert.equal(res.status, 201);
  const project = res.data.project;
  assert.equal(project.name, '市场推广');
  assert.equal(project.color, '#ec4899');
  assert.equal(project.taskCount, 0);

  // 重名（含大小写不敏感）
  res = await api('/projects', { method: 'POST', body: { name: '市场推广' } });
  assert.equal(res.status, 409);
  assert.equal(res.data.error.code, 'PROJECT_NAME_TAKEN');
  assert.ok(res.data.error.fields.name);

  res = await api('/projects', { method: 'POST', body: { name: 'Work' } });
  assert.equal(res.status, 201);
  res = await api('/projects', { method: 'POST', body: { name: 'work' } });
  assert.equal(res.status, 409);

  // 校验错误
  res = await api('/projects', { method: 'POST', body: { name: '   ', color: 'red' } });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.data.error.fields).sort(), ['color', 'name']);
  res = await api('/projects', { method: 'POST', body: { name: '名'.repeat(31) } });
  assert.equal(res.status, 400);
  assert.ok(res.data.error.fields.name);

  // 编辑
  res = await api(`/projects/${project.id}`, {
    method: 'PATCH',
    body: { name: '品牌营销', color: '#0EA5E9' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.project.name, '品牌营销');
  assert.equal(res.data.project.color, '#0ea5e9');
  res = await api(`/projects/${project.id}`, { method: 'PATCH', body: { name: '工作' } });
  assert.equal(res.status, 409);

  // 删除含任务的项目：未强制删除返回 409，带 force=true 级联删除任务
  const task = await createTask({ title: '项目内任务', projectId: project.id });
  res = await api(`/projects/${project.id}`, { method: 'DELETE' });
  assert.equal(res.status, 409);
  assert.equal(res.data.error.code, 'PROJECT_NOT_EMPTY');
  assert.equal(res.data.error.taskCount, 1);

  res = await api('/tasks?projectId=' + project.id);
  assert.equal(res.data.count, 1);

  res = await api(`/projects/${project.id}?force=true`, { method: 'DELETE' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { deleted: true, deletedTasks: 1 });

  res = await api('/tasks');
  assert.equal(res.data.count, 0);
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { title: 'x' } });
  assert.equal(res.status, 404);

  // 不能删除最后一个项目
  const { data: projectData } = await api('/projects');
  for (const p of projectData.projects.slice(0, -1)) {
    const del = await api(`/projects/${p.id}?force=true`, { method: 'DELETE' });
    assert.equal(del.status, 200);
  }
  const remaining = (await api('/projects')).data.projects;
  assert.equal(remaining.length, 1);
  res = await api(`/projects/${remaining[0].id}`, { method: 'DELETE' });
  assert.equal(res.status, 409);
  assert.equal(res.data.error.code, 'LAST_PROJECT');
});

test('[smoke][regression] 统计：全局 / 项目维度与逾期、今日到期', async (t) => {
  const { api, createTask } = await setup(t);

  await createTask({ title: '逾期未完成', projectId: 1, dueDate: localDate(-2) });
  await createTask({ title: '今日到期', projectId: 1, dueDate: localDate(0) });
  await createTask({ title: '未来到期', projectId: 1, dueDate: localDate(3) });
  const done = await createTask({ title: '逾期但已完成', projectId: 1, dueDate: localDate(-5) });
  await api(`/tasks/${done.id}`, { method: 'PATCH', body: { completed: true } });
  await createTask({ title: '个人任务', projectId: 2 });

  let res = await api('/stats');
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, {
    total: 5,
    active: 4,
    completed: 1,
    overdue: 1,
    dueToday: 1,
    completionRate: 20,
  });

  res = await api('/stats?projectId=1');
  assert.deepEqual(res.data, {
    total: 4,
    active: 3,
    completed: 1,
    overdue: 1,
    dueToday: 1,
    completionRate: 25,
  });

  res = await api('/stats?projectId=2');
  assert.deepEqual(res.data, {
    total: 1,
    active: 1,
    completed: 0,
    overdue: 0,
    dueToday: 0,
    completionRate: 0,
  });

  // today 参数：按调用方传入的日期计算逾期与今日到期
  res = await api('/stats?today=2030-01-01');
  assert.equal(res.status, 200);
  assert.equal(res.data.total, 5);
  assert.equal(res.data.overdue, 3); // 3 个带截止日期的未完成任务都早于 2030-01-01
  assert.equal(res.data.dueToday, 0);
  res = await api('/stats?today=not-a-date');
  assert.equal(res.status, 400);

  res = await api('/stats?projectId=999');
  assert.equal(res.status, 404);
  res = await api('/stats?projectId=abc');
  assert.equal(res.status, 400);

  // 项目计数同步更新
  const projects = (await api('/projects')).data.projects;
  assert.deepEqual(
    projects.map((p) => [p.name, p.taskCount, p.activeCount]),
    [
      ['工作', 4, 3],
      ['个人', 1, 1],
      ['学习', 0, 0],
    ]
  );
});

test('[regression] 协议与兜底错误：非法 JSON、数组请求体、超大请求体、未知接口', async (t) => {
  const { api } = await setup(t);

  let res = await api('/tasks', { method: 'POST', rawBody: '{"title": ' });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.code, 'INVALID_JSON');

  res = await api('/tasks', { method: 'POST', rawBody: '[]' });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.code, 'INVALID_BODY');

  res = await api('/tasks', {
    method: 'POST',
    body: { title: '超大请求', notes: 'x'.repeat(200_000), projectId: 1 },
  });
  assert.equal(res.status, 413);
  assert.equal(res.data.error.code, 'PAYLOAD_TOO_LARGE');

  res = await api('/not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.data.error.code, 'NOT_FOUND');
});
