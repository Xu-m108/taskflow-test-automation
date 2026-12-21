import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../../../server/db.js';
import { createApp } from '../../../server/app.js';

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

  async function api(pathname, { method = 'GET', body, rawBody, headers = {} } = {}) {
    const init = { method, headers: { ...headers } };
    if (rawBody !== undefined) {
      init.body = rawBody;
      if (!init.headers['Content-Type']) init.headers['Content-Type'] = 'application/json';
    } else if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${base}/api${pathname}`, init);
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

test('[smoke][regression] 智能日期范围、逾期时间口径、子任务搜索与导航计数', async (t) => {
  const { api, createTask } = await setup(t);

  const old = await createTask({ title: '昨天到期', dueDate: '2026-12-17' });
  const todayAllDay = await createTask({ title: '今天全天', dueDate: '2026-12-18' });
  const todayTimed = await createTask({ title: '今天下午', dueDate: '2026-12-18', dueTime: '15:00' });
  const tomorrow = await createTask({ title: '明天', dueDate: '2026-12-19' });
  const day7 = await createTask({ title: '第七天', dueDate: '2026-12-25' });
  const day8 = await createTask({ title: '第八天', dueDate: '2026-12-26' });
  const completedPast = await createTask({ title: '过去已完成', dueDate: '2026-12-10' });
  await api(`/tasks/${completedPast.id}`, { method: 'PATCH', body: { completed: true } });
  const withSubtask = await createTask({
    title: '出差准备',
    dueDate: '2026-12-19',
    subtasks: [{ title: '预订机票' }, { title: '整理行李' }],
  });

  const q = new URLSearchParams({ today: '2026-12-18', now: '2026-12-18T16:00' }).toString();
  let res = await api(`/tasks?dateScope=today&${q}&sort=due_asc`);
  assert.deepEqual(res.data.tasks.map((task) => task.title), ['今天下午', '今天全天']);

  res = await api(`/tasks?dateScope=upcoming&${q}&sort=due_asc`);
  assert.deepEqual(res.data.tasks.map((task) => task.title), ['明天', '出差准备', '第七天']);

  res = await api(`/tasks?dateScope=overdue&${q}&sort=due_asc`);
  assert.deepEqual(res.data.tasks.map((task) => task.title), ['昨天到期', '今天下午']);

  res = await api(`/tasks?dateScope=overdue&today=2026-12-18&now=2026-12-18T14:00&sort=due_asc`);
  assert.deepEqual(res.data.tasks.map((task) => task.title), ['昨天到期']);

  res = await api(`/stats?dateScope=today&${q}`);
  assert.deepEqual(res.data, { total: 2, active: 2, completed: 0, overdue: 1, dueToday: 2, completionRate: 0 });
  res = await api(`/stats?dateScope=upcoming&${q}`);
  assert.equal(res.data.total, 3);
  res = await api(`/stats?dateScope=overdue&${q}`);
  assert.equal(res.data.total, 2);
  assert.equal(res.data.overdue, 2);

  res = await api(`/nav-counts?${q}`);
  assert.equal(res.data.today, 2);
  assert.equal(res.data.upcoming, 3);
  assert.equal(res.data.overdue, 2);

  res = await api(`/tasks?q=${encodeURIComponent('机票')}&${q}`);
  assert.deepEqual(res.data.tasks.map((task) => task.title), ['出差准备']);

  res = await api(`/tasks?today=2026-12-18&now=2026-12-18T16:00&projectIds=1,2&priority=high,medium`);
  assert.ok(res.data.count >= 8);
  res = await api(`/tasks?priority=urgent`);
  assert.equal(res.status, 400);
  res = await api(`/tasks?dateScope=bad`);
  assert.equal(res.status, 400);
});

test('[regression] 子任务：校验、完成联动、取消完成与搜索', async (t) => {
  const { api, createTask } = await setup(t);

  let res = await api('/tasks', {
    method: 'POST',
    body: {
      title: '父任务',
      projectId: 1,
      subtasks: [{ title: '第一步' }, { title: '第二步' }, { title: '第三步' }],
    },
  });
  assert.equal(res.status, 201);
  let task = res.data.task;
  assert.equal(task.subtasks.length, 3);
  assert.equal(task.subtasks[0].completed, false);

  // 第 31 个子任务与空标题校验
  res = await api('/tasks', {
    method: 'POST',
    body: { title: '超限', projectId: 1, subtasks: Array.from({ length: 31 }, (_, i) => ({ title: `子任务${i}` })) },
  });
  assert.equal(res.status, 400);
  assert.match(res.data.error.fields.subtasks, /30/);
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { subtasks: [{ title: '  ' }] } });
  assert.equal(res.status, 400);

  // 只勾选一个子任务不会完成父任务
  const subtasks = task.subtasks.map((st, index) => ({ id: st.id, title: st.title, completed: index === 0 }));
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { subtasks } });
  assert.equal(res.status, 200);
  assert.equal(res.data.task.completed, false);
  assert.equal(res.data.task.subtasks.filter((st) => st.completed).length, 1);

  // 完成父任务：自动完成全部子任务
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { completed: true } });
  assert.equal(res.data.task.completed, true);
  assert.ok(res.data.task.subtasks.every((st) => st.completed));

  // 取消完成父任务：子任务保持已完成
  res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { completed: false } });
  assert.equal(res.data.task.completed, false);
  assert.ok(res.data.task.subtasks.every((st) => st.completed));

  // 删除父任务级联，统计只按父任务计数
  await createTask({ title: '普通任务' });
  res = await api('/stats');
  assert.equal(res.data.total, 2);
  res = await api('/tasks?q=' + encodeURIComponent('第二步'));
  assert.deepEqual(res.data.tasks.map((x) => x.title), ['父任务']);
});

test('[regression] 重复任务：每日、多选星期、月末锚点、结束日期、跳过与取消完成回滚', async (t) => {
  const { api, createTask } = await setup(t);

  // 重复任务必须有截止日期
  let res = await api('/tasks', {
    method: 'POST',
    body: { title: '无日期重复', projectId: 1, recurrence: { type: 'daily' } },
  });
  assert.equal(res.status, 400);
  assert.ok(res.data.error.fields.dueDate);

  // 每天 + 子任务 + 提醒继承
  const daily = await createTask({
    title: '每日站会',
    dueDate: '2026-12-18',
    dueTime: '09:30',
    reminderOffset: 10,
    recurrence: { type: 'daily' },
    subtasks: [{ title: '同步进度', completed: true }, { title: '记录阻塞' }],
  });
  res = await api(`/tasks/${daily.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-18' } });
  assert.equal(res.status, 200);
  assert.equal(res.data.nextTask.dueDate, '2026-12-19');
  assert.equal(res.data.nextTask.completed, false);
  assert.equal(res.data.nextTask.dueTime, '09:30');
  assert.equal(res.data.nextTask.reminderOffset, 10);
  assert.deepEqual(res.data.nextTask.subtasks.map((st) => [st.title, st.completed]), [['同步进度', false], ['记录阻塞', false]]);
  assert.equal(res.data.nextTask.generatedFromId, daily.id);

  // 重复标记完成不重复生成
  const beforeCount = (await api('/tasks')).data.count;
  res = await api(`/tasks/${daily.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-18' } });
  assert.equal(res.data.nextTask, null);
  assert.equal((await api('/tasks')).data.count, beforeCount);

  // 取消完成会回滚未编辑的下一期
  res = await api(`/tasks/${daily.id}`, { method: 'PATCH', body: { completed: false } });
  assert.equal(res.data.rolledBackTaskIds.length, 1);
  res = await api(`/tasks/${res.data.rolledBackTaskIds[0]}`);
  assert.equal(res.status, 404);

  // 每周一/三/五：12-18（周五）在 12-19 完成，下一期为 12-21（周一）
  const weekly = await createTask({
    title: '每周例行',
    dueDate: '2026-12-18',
    recurrence: { type: 'weekly', weekdays: [1, 3, 5] },
  });
  res = await api(`/tasks/${weekly.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-19' } });
  assert.equal(res.data.nextTask.dueDate, '2026-12-21');

  // 提前完成：下一期仍为严格晚于原截止日的最近一次
  const weeklyEarly = await createTask({
    title: '提前完成',
    dueDate: '2026-12-18',
    recurrence: { type: 'weekly', weekdays: [1, 3, 5] },
  });
  res = await api(`/tasks/${weeklyEarly.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-17' } });
  assert.equal(res.data.nextTask.dueDate, '2026-12-21');

  // 每月 31 日：1-31 → 2 月最后一天 → 3-31
  let monthly = await createTask({
    title: '月末账单',
    dueDate: '2026-01-31',
    recurrence: { type: 'monthly', day: 31 },
  });
  res = await api(`/tasks/${monthly.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-01-31' } });
  assert.equal(res.data.nextTask.dueDate, '2026-02-28');
  monthly = res.data.nextTask;
  res = await api(`/tasks/${monthly.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-02-28' } });
  assert.equal(res.data.nextTask.dueDate, '2026-03-31');

  // 每月最后一天
  let lastDay = await createTask({
    title: '最后一天',
    dueDate: '2026-02-28',
    recurrence: { type: 'monthly', lastDay: true },
  });
  res = await api(`/tasks/${lastDay.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-02-28' } });
  assert.equal(res.data.nextTask.dueDate, '2026-03-31');

  // 结束日期后不再生成
  const ended = await createTask({
    title: '结束的重复',
    dueDate: '2026-12-18',
    recurrence: { type: 'daily', endDate: '2026-12-18' },
  });
  res = await api(`/tasks/${ended.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-18' } });
  assert.equal(res.data.nextTask, null);

  // 跳过本次：不记为完成，按 max(截止日, 今天) 生成下一期
  const toSkip = await createTask({
    title: '跳过测试',
    dueDate: '2026-12-18',
    recurrence: { type: 'daily' },
  });
  res = await api(`/tasks/${toSkip.id}/skip`, { method: 'POST', body: { today: '2026-12-20' } });
  assert.equal(res.status, 200);
  assert.equal(res.data.task.dueDate, '2026-12-21');
  assert.equal(res.data.task.completed, false);
  assert.equal((await api(`/tasks/${toSkip.id}`)).status, 404);

  // 编辑后的下一期不会被取消完成回滚
  const edited = await createTask({ title: '编辑回滚', dueDate: '2026-12-18', recurrence: { type: 'daily' } });
  res = await api(`/tasks/${edited.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-18' } });
  const nextId = res.data.nextTask.id;
  await api(`/tasks/${nextId}`, { method: 'PATCH', body: { title: '手动修改的下一期' } });
  res = await api(`/tasks/${edited.id}`, { method: 'PATCH', body: { completed: false } });
  assert.equal(res.data.rolledBackTaskIds.length, 0);
  assert.equal((await api(`/tasks/${nextId}`)).status, 200);

  // 规则校验
  res = await api('/tasks', {
    method: 'POST',
    body: { title: '坏规则', projectId: 1, dueDate: '2026-12-18', recurrence: { type: 'weekly', weekdays: [] } },
  });
  assert.equal(res.status, 400);
  res = await api('/tasks', {
    method: 'POST',
    body: { title: '坏月末', projectId: 1, dueDate: '2026-12-18', recurrence: { type: 'monthly', day: 32 } },
  });
  assert.equal(res.status, 400);
});

test('[regression] 提醒：排期、到点触发、去重、稍后提醒、取消与错过补发', async (t) => {
  const { api, createTask } = await setup(t);

  const task = await createTask({
    title: '下午开会',
    dueDate: '2026-12-18',
    dueTime: '15:00',
    reminderOffset: 10,
    subtasks: [{ title: '准备材料' }],
  });

  let res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-18T14:49' } });
  assert.equal(res.data.reminders.length, 0);
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-18T14:50' } });
  assert.equal(res.data.reminders.length, 1);
  assert.equal(res.data.reminders[0].scheduledFor, '2026-12-18T14:50');
  assert.equal(res.data.reminders[0].unread, true);
  assert.equal(res.data.reminders[0].missed, false);
  assert.equal(res.data.unread, 1);
  assert.equal(res.data.reminders[0].task.title, '下午开会');

  // 同一提醒不重复触发
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-18T14:51' } });
  assert.equal(res.data.reminders.length, 1);
  assert.equal(res.data.unread, 1);

  // 稍后提醒：原提醒已读，新提醒在 15:10 触发
  res = await api(`/reminders/${res.data.reminders[0].id}/snooze`, {
    method: 'POST',
    body: { until: '2026-12-18T15:10', now: '2026-12-18T14:52' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.unread, 0);
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-18T15:10' } });
  assert.equal(res.data.reminders.length, 2);
  assert.equal(res.data.unread, 1);
  assert.equal(res.data.reminders[0].scheduledFor, '2026-12-18T15:10');

  // 全部已读
  res = await api('/reminders/read-all', { method: 'POST' });
  assert.equal(res.data.unread, 0);

  // 保存时提醒时间已过：不排期
  const pastTask = await createTask({
    title: '已过提醒',
    dueDate: '2026-12-18',
    dueTime: '15:00',
    reminderOffset: 10,
    nowLocal: '2026-12-18T14:55',
  });
  assert.equal(pastTask.reminderOffset, 10);
  const afterPast = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-18T15:30' } });
  assert.ok(!afterPast.data.reminders.some((item) => item.taskId === pastTask.id));

  // 完成/删除取消待触发提醒
  const cancelled = await createTask({
    title: '完成后取消',
    dueDate: '2026-12-19',
    dueTime: '10:00',
    reminderOffset: 10,
  });
  res = await api(`/tasks/${cancelled.id}`, {
    method: 'PATCH',
    body: { completed: true, nowLocal: '2026-12-18T14:00' },
  });
  assert.equal(res.data.task.completed, true);
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-19T10:00' } });
  assert.ok(!res.data.reminders.some((item) => item.taskId === cancelled.id));

  // 仅修改标题/备注不会清除尚未触发的提醒
  const editPending = await createTask({
    title: '改名前',
    dueDate: '2026-12-19',
    dueTime: '11:00',
    reminderOffset: 10,
  });
  await api(`/tasks/${editPending.id}`, {
    method: 'PATCH',
    body: { title: '改名后', notes: '只改了文字' },
  });
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-19T10:50' } });
  const editedReminder = res.data.reminders.find((item) => item.taskId === editPending.id);
  assert.ok(editedReminder);
  assert.equal(editedReminder.task.title, '改名后');
  await api(`/reminders/${editedReminder.id}/read`, { method: 'POST' });

  // 24 小时内补发；超过 24 小时不再补发
  const missed = await createTask({
    title: '错过的提醒',
    dueDate: '2026-12-17',
    dueTime: '10:00',
    reminderOffset: 0,
  });
  const tooOld = await createTask({
    title: '太久以前',
    dueDate: '2026-12-15',
    dueTime: '10:00',
    reminderOffset: 0,
  });
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-17T11:00' } });
  let missedItem = res.data.reminders.find((item) => item.taskId === missed.id);
  assert.ok(missedItem);
  assert.equal(missedItem.missed, true);
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-18T12:00' } });
  assert.ok(!res.data.reminders.some((item) => item.taskId === tooOld.id));
  assert.ok(res.data.reminders.some((item) => item.taskId === missed.id));

  // 全天任务 09:00 基准 + 自定义参数校验
  const allDay = await createTask({
    title: '全天提醒',
    dueDate: '2026-12-20',
    reminderOffset: 0,
  });
  res = await api('/reminders/poll', { method: 'POST', body: { now: '2026-12-20T09:00' } });
  assert.ok(res.data.reminders.some((item) => item.taskId === allDay.id));
  res = await api('/tasks', {
    method: 'POST',
    body: { title: '无效提醒', projectId: 1, dueDate: '2026-12-20', reminderOffset: 10081 },
  });
  assert.equal(res.status, 400);
  res = await api('/reminders/poll', { method: 'POST', body: { now: 'bad' } });
  assert.equal(res.status, 400);
});

test('[regression] 自定义筛选视图：CRUD、计数、校验与上限', async (t) => {
  const { api, createTask } = await setup(t);

  await createTask({ title: '工作高优', projectId: 1, priority: 'high', dueDate: '2026-12-19' });
  await createTask({ title: '学习中优', projectId: 3, priority: 'medium', dueDate: '2026-12-20' });
  await createTask({ title: '工作完成', projectId: 1, priority: 'high', dueDate: '2026-12-19' });
  await api('/tasks/3', { method: 'PATCH', body: { completed: true } });

  let res = await api('/views', {
    method: 'POST',
    body: {
      name: '本周重点',
      definition: { projectIds: [1, 3], priorities: ['high', 'medium'], dueType: 'upcoming', status: 'active', sort: 'due_asc' },
    },
  });
  assert.equal(res.status, 201);
  const view = res.data.view;
  assert.equal(view.name, '本周重点');
  assert.deepEqual(view.definition.projectIds, [1, 3]);

  res = await api('/nav-counts?today=2026-12-18&now=2026-12-18T10:00');
  assert.equal(res.data.views[view.id], 2);
  res = await api('/views');
  assert.equal(res.data.views.length, 1);

  res = await api('/views', {
    method: 'POST',
    body: { name: '本周重点', definition: { priorities: ['high'] } },
  });
  assert.equal(res.status, 409);
  assert.equal(res.data.error.code, 'VIEW_NAME_TAKEN');

  res = await api('/views', { method: 'POST', body: { name: '空视图', definition: {} } });
  assert.equal(res.status, 400);

  res = await api('/views', {
    method: 'POST',
    body: { name: '坏日期', definition: { dueType: 'custom', dueFrom: '2026-12-20', dueTo: '2026-12-19' } },
  });
  assert.equal(res.status, 400);

  res = await api(`/views/${view.id}`, {
    method: 'PATCH',
    body: { name: '本周重点（更新）', definition: { priorities: ['high'], status: 'active', sort: 'priority_desc' } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.view.name, '本周重点（更新）');

  res = await api('/nav-counts?today=2026-12-18&now=2026-12-18T10:00');
  assert.equal(res.data.views[view.id], 1);

  res = await api(`/views/${view.id}`, { method: 'DELETE' });
  assert.equal(res.status, 200);
  res = await api('/views');
  assert.equal(res.data.views.length, 0);

  // 上限 20 个
  for (let i = 0; i < 20; i += 1) {
    res = await api('/views', {
      method: 'POST',
      body: { name: `视图${i}`, definition: { priorities: ['high'] } },
    });
    assert.equal(res.status, 201);
  }
  res = await api('/views', {
    method: 'POST',
    body: { name: '第21个', definition: { priorities: ['high'] } },
  });
  assert.equal(res.status, 400);
  assert.match(res.data.error.message, /20/);
});

test('[regression] 批量操作与撤销：移动、优先级、日期、完成生成下一期、取消完成回滚与删除', async (t) => {
  const { api, createTask } = await setup(t);

  const a = await createTask({ title: 'A', projectId: 1, priority: 'low', dueDate: '2026-12-20', subtasks: [{ title: 'a1' }] });
  const b = await createTask({ title: 'B', projectId: 1, priority: 'low', dueDate: '2026-12-21' });
  const repeat = await createTask({
    title: '循环',
    projectId: 1,
    dueDate: '2026-12-18',
    recurrence: { type: 'daily' },
    subtasks: [{ title: '子项' }],
  });

  // 批量移动 + 撤销
  let res = await api('/tasks/batch', {
    method: 'POST',
    body: { action: 'move', ids: [a.id, b.id], projectId: 2 },
  });
  assert.equal(res.status, 200);
  assert.ok(res.data.undoToken);
  assert.equal((await api(`/tasks/${a.id}`)).data.task.projectId, 2);
  res = await api(`/undo/${res.data.undoToken}`, { method: 'POST', body: {} });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${a.id}`)).data.task.projectId, 1);
  assert.equal((await api(`/tasks/${a.id}`)).data.task.subtasks.length, 1);

  // 批量完成（含未完成子任务与重复任务）
  res = await api('/tasks/batch', {
    method: 'POST',
    body: {
      action: 'complete',
      ids: [a.id, repeat.id],
      completedDate: '2026-12-18',
      nowLocal: '2026-12-18T10:00',
    },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.generatedCount, 1);
  const tasksAfterComplete = (await api('/tasks')).data.tasks;
  assert.equal(tasksAfterComplete.find((x) => x.id === a.id).subtasks[0].completed, true);
  const generated = tasksAfterComplete.find((x) => x.generatedFromId === repeat.id);
  assert.equal(generated.dueDate, '2026-12-19');

  // 撤销批量完成：父任务恢复未完成，自动生成的下一期被删除
  res = await api(`/undo/${res.data.undoToken}`, { method: 'POST', body: {} });
  assert.equal(res.status, 200);
  const tasksAfterUndo = (await api('/tasks')).data.tasks;
  assert.equal(tasksAfterUndo.find((x) => x.id === a.id).completed, false);
  assert.equal(tasksAfterUndo.find((x) => x.id === a.id).subtasks[0].completed, false);
  assert.equal(tasksAfterUndo.find((x) => x.id === repeat.id).completed, false);
  assert.equal(tasksAfterUndo.some((x) => x.generatedFromId === repeat.id), false);

  // 再完成重复任务，然后批量取消完成并撤销
  res = await api(`/tasks/${repeat.id}`, { method: 'PATCH', body: { completed: true, completedDate: '2026-12-18' } });
  const nextId = res.data.nextTask.id;
  res = await api('/tasks/batch', { method: 'POST', body: { action: 'uncomplete', ids: [repeat.id] } });
  assert.equal(res.data.rolledBackCount, 1);
  assert.equal((await api(`/tasks/${nextId}`)).status, 404);
  res = await api(`/undo/${res.data.undoToken}`, { method: 'POST', body: {} });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${repeat.id}`)).data.task.completed, true);
  assert.equal((await api(`/tasks/${nextId}`)).status, 200);

  // 批量删除 + 撤销
  res = await api('/tasks/batch', { method: 'POST', body: { action: 'delete', ids: [a.id, repeat.id, nextId] } });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${a.id}`)).status, 404);
  res = await api(`/undo/${res.data.undoToken}`, { method: 'POST', body: {} });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${a.id}`)).data.task.title, 'A');
  assert.equal((await api(`/tasks/${nextId}`)).data.task.title, '循环');

  // 批量优先级、截止日期（保留时间/提醒；清除日期同时清除）
  const timed = await createTask({ title: '带时间', dueDate: '2026-12-22', dueTime: '15:00', reminderOffset: 10 });
  res = await api('/tasks/batch', { method: 'POST', body: { action: 'priority', ids: [timed.id], priority: 'high' } });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${timed.id}`)).data.task.priority, 'high');
  res = await api('/tasks/batch', {
    method: 'POST',
    body: { action: 'dueDate', ids: [timed.id], dueDate: '2026-12-23', nowLocal: '2026-12-18T10:00' },
  });
  assert.equal(res.status, 200);
  let updated = (await api(`/tasks/${timed.id}`)).data.task;
  assert.equal(updated.dueDate, '2026-12-23');
  assert.equal(updated.dueTime, '15:00');
  assert.equal(updated.reminderOffset, 10);
  res = await api('/tasks/batch', { method: 'POST', body: { action: 'dueDate', ids: [timed.id], dueDate: null } });
  updated = (await api(`/tasks/${timed.id}`)).data.task;
  assert.equal(updated.dueDate, null);
  assert.equal(updated.dueTime, null);
  assert.equal(updated.reminderOffset, null);

  // 清除已完成响应体保持兼容，并通过响应头提供撤销 token
  const done = await createTask({ title: '待清除', completed: false });
  await api(`/tasks/${done.id}`, { method: 'PATCH', body: { completed: true } });
  res = await api('/tasks/clear-completed', { method: 'POST' });
  assert.equal(res.status, 200);
  assert.ok(res.data.deleted >= 1);
  const token = res.headers.get('x-undo-token');
  assert.ok(token);
  res = await api(`/undo/${token}`, { method: 'POST', body: {} });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${done.id}`)).status, 200);

  // 过期/不存在的撤销 token
  res = await api('/undo/not-a-real-token', { method: 'POST', body: {} });
  assert.equal(res.status, 410);
  assert.equal(res.data.error.code, 'UNDO_EXPIRED');
});

test('[regression] 任务模板：CRUD、复用排序、校验与项目删除后的自动改挂', async (t) => {
  const { api, createTask } = await setup(t);

  let res = await api('/templates', {
    method: 'POST',
    body: {
      name: '周报',
      title: '撰写周报',
      notes: '整理本周进展',
      projectId: 1,
      priority: 'high',
      subtasks: [{ title: '收集数据' }, { title: '同步下周计划' }],
    },
  });
  assert.equal(res.status, 201);
  const template = res.data.template;
  assert.equal(template.title, '撰写周报');
  assert.equal(template.subtasks.length, 2);

  res = await api('/templates', {
    method: 'POST',
    body: { name: '周报', projectId: 1, priority: 'medium', subtasks: [] },
  });
  assert.equal(res.status, 409);
  res = await api('/templates', {
    method: 'POST',
    body: { name: '', projectId: 1, priority: 'medium', subtasks: [] },
  });
  assert.equal(res.status, 400);
  res = await api('/templates', {
    method: 'POST',
    body: { name: '超限', projectId: 1, priority: 'medium', subtasks: Array.from({ length: 31 }, (_, i) => ({ title: `s${i}` })) },
  });
  assert.equal(res.status, 400);

  res = await api('/templates', {
    method: 'POST',
    body: { name: '会议纪要', projectId: 3, priority: 'low', subtasks: [{ title: '记录结论' }] },
  });
  await api(`/templates/${template.id}/touch`, { method: 'POST' });
  res = await api('/templates');
  assert.equal(res.data.templates[0].name, '周报');
  assert.ok(res.data.templates[0].lastUsedAt);

  // 编辑模板不影响任务（任务不保存模板引用）
  res = await api(`/templates/${template.id}`, {
    method: 'PATCH',
    body: { name: '周报模板', title: '写周报', notes: '新备注', projectId: 1, priority: 'medium', subtasks: [{ title: '新清单' }] },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.template.name, '周报模板');
  assert.deepEqual(res.data.template.subtasks, [{ title: '新清单' }]);

  // 删除被模板引用的项目：模板自动改挂到剩余的第一个项目
  const project = (await api('/projects', { method: 'POST', body: { name: '临时项目', color: '#ec4899' } })).data.project;
  res = await api('/templates', {
    method: 'POST',
    body: { name: '临时模板', projectId: project.id, priority: 'high', subtasks: [] },
  });
  const tempTemplate = res.data.template;
  res = await api(`/projects/${project.id}?force=true`, { method: 'DELETE' });
  assert.equal(res.status, 200);
  res = await api('/templates');
  const moved = res.data.templates.find((x) => x.id === tempTemplate.id);
  assert.notEqual(moved.projectId, project.id);
  assert.ok([1, 2, 3].includes(moved.projectId));

  // 删除模板不影响任务
  const task = await createTask({ title: '已有任务' });
  res = await api(`/templates/${template.id}`, { method: 'DELETE' });
  assert.equal(res.status, 200);
  assert.equal((await api(`/tasks/${task.id}`)).status, 200);

  // 最多 20 个模板：先清空已有模板
  for (const item of (await api('/templates')).data.templates) {
    await api(`/templates/${item.id}`, { method: 'DELETE' });
  }
  for (let i = 0; i < 20; i += 1) {
    res = await api('/templates', { method: 'POST', body: { name: `模板${i}`, projectId: 1, priority: 'low', subtasks: [] } });
    assert.equal(res.status, 201);
  }
  res = await api('/templates', { method: 'POST', body: { name: '第21个模板', projectId: 1, priority: 'low', subtasks: [] } });
  assert.equal(res.status, 400);
  assert.match(res.data.error.message, /20/);
});

test('[regression] 导出、CSV、覆盖恢复、校验失败不改数据与旧版本备份迁移', async (t) => {
  const { api, createTask } = await setup(t);

  await createTask({
    title: '=1+1 周报',
    notes: '含"引号"与,逗号',
    projectId: 1,
    priority: 'high',
    dueDate: '2026-12-20',
    dueTime: '10:00',
    recurrence: { type: 'weekly', weekdays: [1, 5] },
    reminderOffset: 30,
    subtasks: [{ title: '子任务一', completed: true }, { title: '子任务二' }],
  });
  await api('/tasks/1', { method: 'PATCH', body: { completed: true, completedDate: '2026-12-18' } });
  await api('/views', { method: 'POST', body: { name: '重点', definition: { priorities: ['high'] } } });
  await api('/templates', {
    method: 'POST',
    body: { name: '周报', title: '写周报', notes: '', projectId: 1, priority: 'high', subtasks: [{ title: '步骤' }] },
  });

  const backupRes = await api('/backup');
  assert.equal(backupRes.status, 200);
  const backup = backupRes.data;
  assert.equal(backup.app, 'taskflow');
  assert.equal(backup.schemaVersion, 2);
  assert.equal(backup.data.projects.length, 3);
  assert.ok(backup.data.tasks.length >= 2);
  assert.equal(backup.data.savedViews.length, 1);
  assert.equal(backup.data.templates.length, 1);
  assert.equal(backup.data.tasks[0].recurrence.type, 'weekly');
  assert.equal(backup.data.tasks[0].subtasks.length, 2);
  const taskCountBefore = backup.data.tasks.length;

  // CSV：BOM、表头、公式注入中和
  let res = await api('/export/csv');
  assert.equal(res.status, 200);
  assert.ok(res.data.csv.startsWith('\uFEFF任务标题,备注,项目,优先级,状态,截止日期,截止时间,重复规则,子任务摘要,创建时间,完成时间'));
  assert.match(res.data.csv, /'=1\+1 周报/);
  assert.match(res.data.csv, /含""引号""与,逗号/);
  assert.match(res.data.csv, /每周一、五/);
  assert.match(res.data.csv, /\[x\] 子任务一；\[x\] 子任务二/);
  assert.match(res.data.csv, /\[ \] 子任务一；\[ \] 子任务二/);

  // 修改现有数据后覆盖恢复
  await createTask({ title: '导入后应消失' });
  await api('/projects', { method: 'POST', body: { name: '导入后应消失的项目' } });
  const removedProjectId = 3;
  await api(`/projects/${removedProjectId}?force=true`, { method: 'DELETE' });

  res = await api('/import', {
    method: 'POST',
    body: { ...backup, nowLocal: '2026-12-18T10:00' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.imported.projects, 3);
  assert.equal(res.data.imported.tasks, taskCountBefore);
  assert.equal(res.data.imported.savedViews, 1);
  assert.equal(res.data.imported.templates, 1);

  const tasksAfter = (await api('/tasks')).data.tasks;
  assert.equal(tasksAfter.length, taskCountBefore);
  assert.ok(!tasksAfter.some((task) => task.title === '导入后应消失'));
  const restoredRepeat = tasksAfter.find((task) => task.generatedFromId !== null);
  assert.equal(restoredRepeat.recurrence.type, 'weekly');
  assert.equal(restoredRepeat.subtasks.length, 2);
  assert.equal(restoredRepeat.dueDate, '2026-12-21');
  const projectsAfter = (await api('/projects')).data.projects;
  assert.equal(projectsAfter.length, 3);
  assert.ok(projectsAfter.some((p) => p.id === removedProjectId));
  res = await api('/views');
  assert.equal(res.data.views[0].name, '重点');
  res = await api('/templates');
  assert.equal(res.data.templates[0].name, '周报');

  // 校验失败：现有数据保持不变
  const beforeInvalid = (await api('/tasks')).data.count;
  const invalidBackups = [
    { ...backup, app: 'other' },
    { ...backup, schemaVersion: 99 },
    { ...backup, data: { ...backup.data, projects: [] } },
    { ...backup, data: { ...backup.data, tasks: [{ ...backup.data.tasks[0], projectId: 999 }] } },
    { ...backup, data: { ...backup.data, tasks: [{ ...backup.data.tasks[0], recurrence: { type: 'weekly', weekdays: [] } }] } },
    { ...backup, data: { ...backup.data, tasks: [{ ...backup.data.tasks[0], title: '题'.repeat(101) }] } },
  ];
  for (const invalid of invalidBackups) {
    res = await api('/import', { method: 'POST', body: invalid });
    assert.equal(res.status, 400, JSON.stringify(invalid).slice(0, 80));
    assert.equal(res.data.error.code, 'INVALID_BACKUP');
    assert.equal((await api('/tasks')).data.count, beforeInvalid);
  }

  // 旧版备份（schemaVersion 1，缺少新增字段）可自动迁移
  const v1 = {
    app: 'taskflow',
    schemaVersion: 1,
    exportedAt: '2026-01-01T00:00:00.000Z',
    data: {
      projects: [{ id: 10, name: '旧项目', color: '#4f6ef7', createdAt: '2026-01-01T00:00:00.000Z' }],
      tasks: [
        {
          id: 20,
          title: '旧任务',
          notes: '',
          projectId: 10,
          priority: 'medium',
          dueDate: '2026-01-02',
          completed: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    },
  };
  res = await api('/import', { method: 'POST', body: v1 });
  assert.equal(res.status, 200);
  res = await api('/tasks');
  assert.equal(res.data.tasks.length, 1);
  assert.equal(res.data.tasks[0].title, '旧任务');
  assert.equal(res.data.tasks[0].dueTime, null);
  assert.equal(res.data.tasks[0].recurrence, null);
  assert.deepEqual(res.data.tasks[0].subtasks, []);
  assert.equal((await api('/views')).data.views.length, 0);
});

test('[regression] 旧数据库文件可自动迁移新增列', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'taskflow-migrate-'));
  const file = path.join(dir, 'old.db');
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      color TEXT NOT NULL DEFAULT '#4f6ef7',
      created_at TEXT NOT NULL
    );
    CREATE TABLE tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      priority TEXT NOT NULL DEFAULT 'medium',
      due_date TEXT,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  old.prepare('INSERT INTO projects (name, color, created_at) VALUES (?, ?, ?)').run('工作', '#4f6ef7', '2026-01-01T00:00:00.000Z');
  old.prepare('INSERT INTO tasks (title, notes, project_id, priority, due_date, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    '旧数据',
    '',
    1,
    'medium',
    '2026-12-18',
    0,
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  );
  old.close();

  const db = openDatabase(file);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const columns = db.prepare('PRAGMA table_info(tasks)').all().map((column) => column.name);
  for (const name of ['due_time', 'recurrence_json', 'series_id', 'generated_from_id', 'reminder_offset']) {
    assert.ok(columns.includes(name), `缺少迁移列：${name}`);
  }
  const row = db.prepare('SELECT * FROM tasks WHERE title = ?').get('旧数据');
  assert.equal(row.due_time, null);
  assert.equal(row.recurrence_json, null);
  assert.equal(row.reminder_offset, null);
  assert.equal(Number(db.prepare('PRAGMA user_version').get().user_version), 2);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
  for (const table of ['subtasks', 'reminders', 'saved_views', 'templates', 'undo_operations']) {
    assert.ok(tables.includes(table), `缺少迁移表：${table}`);
  }
});
