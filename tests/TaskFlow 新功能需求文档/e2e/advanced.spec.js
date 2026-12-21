import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import {
  resetData,
  openApp,
  reloadApp,
  createTask,
  getProjectId,
  taskRow,
  dateOffset,
} from '../../support/helpers.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function currentLocalTime() {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

test.describe('提醒、日历、模板与数据备份', () => {
  test.use({ viewport: { width: 1280, height: 1100 } });

  test('提醒中心：到点触发、未读数、全部已读与完成任务', { tag: ['@smoke', '@regression'] }, async ({ page, request }) => {
    await resetData(request);
    const time = currentLocalTime();
    await createTask(request, {
      title: '马上开会',
      dueDate: dateOffset(0),
      dueTime: time,
      reminderOffset: 0,
    });
    await createTask(request, {
      title: '第二条提醒',
      dueDate: dateOffset(0),
      dueTime: time,
      reminderOffset: 0,
    });
    await openApp(page);

    await expect(page.locator('#reminderUnread')).toBeVisible();
    await expect(page.locator('#reminderUnread')).toHaveText('2');
    await expect(page.getByRole('status').filter({ hasText: '您有 2 条新提醒' })).toBeVisible();

    await page.locator('#reminderBtn').click();
    const panel = page.locator('#reminderPanel');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('提醒中心');
    await expect(panel).toContainText('关闭浏览器后不会推送');
    await expect(panel.locator('.reminder-item')).toHaveCount(2);
    await expect(panel.locator('.reminder-item.unread')).toHaveCount(2);

    // 全部已读
    await panel.getByRole('button', { name: '全部已读' }).click();
    await expect(page.locator('#reminderUnread')).toBeHidden();
    await expect(panel.locator('.reminder-item.unread')).toHaveCount(0);
    await expect(panel.getByRole('button', { name: '全部已读' })).toBeDisabled();

    // 在提醒中心直接完成任务
    await panel.getByRole('button', { name: '完成提醒任务：马上开会' }).click();
    await expect(panel.locator('.reminder-item').filter({ hasText: '马上开会' })).toContainText('任务已完成');
    await expect(taskRow(page, '马上开会')).toHaveClass(/done/);
    await expect(taskRow(page, '第二条提醒')).not.toHaveClass(/done/);
    const tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '马上开会').completed).toBe(true);
  });

  test('日历视图：月视图、更多任务、未排期拖拽改期、勾选已完成与新建预填', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    const workId = await getProjectId(request, '工作');
    const today = dateOffset(0);
    await createTask(request, {
      title: '重复日程',
      projectId: workId,
      dueDate: today,
      dueTime: '08:00',
      priority: 'high',
      recurrence: { type: 'daily' },
    });
    await createTask(request, { title: '日程1', projectId: workId, dueDate: today });
    await createTask(request, { title: '日程2', projectId: workId, dueDate: today });
    await createTask(request, { title: '日程3', projectId: workId, dueDate: today });
    await createTask(request, { title: '日程4', projectId: workId, dueDate: today });
    await createTask(request, { title: '已完成日程', projectId: workId, dueDate: today, completed: true });
    await createTask(request, { title: '未排期任务', projectId: workId });
    await openApp(page);

    await page.locator('#navCalendarBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '日历' })).toBeVisible();
    await expect(page.locator('#calendarPanel')).toBeVisible();
    await expect(page.locator('#taskPanel')).toBeHidden();
    const now = new Date();
    await expect(page.locator('#calTitle')).toHaveText(`${now.getFullYear()}年${now.getMonth() + 1}月`);

    const todayCell = page.locator(`.calendar-cell[data-date="${today}"]`);
    await expect(todayCell).toBeVisible();
    await expect(todayCell.locator('.calendar-chip')).toHaveCount(3);
    await expect(todayCell.locator('.calendar-chip').nth(0)).toContainText('重复日程');
    await expect(todayCell.locator('.calendar-chip').nth(0)).toHaveAttribute('draggable', 'false');
    await expect(todayCell.locator('.calendar-chip').nth(0)).toHaveAttribute('title', /重复任务/);
    await expect(todayCell.locator('.calendar-chip').filter({ hasText: '已完成日程' })).toHaveCount(0);
    await expect(todayCell.locator('.calendar-more')).toHaveText('+2 更多');

    // +N 更多 → 当天全部任务弹层 → 点击任务编辑
    await todayCell.locator('.calendar-more').click();
    const dayDialog = page.locator('#calendarDayDialog');
    await expect(dayDialog).toBeVisible();
    await expect(dayDialog.locator('.calendar-day-item')).toHaveCount(5);
    await dayDialog.locator('.calendar-day-item').filter({ hasText: '日程4' }).click();
    await expect(dayDialog).toBeHidden();
    const editDialog = page.getByRole('dialog', { name: '编辑任务' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel('任务标题')).toHaveValue('日程4');
    await editDialog.getByRole('button', { name: '取消' }).click();
    await expect(editDialog).toBeHidden();

    // 显示已完成
    await page.locator('#calShowCompleted').check();
    await expect(todayCell.locator('.calendar-more')).toHaveText('+3 更多');
    await page.locator('#calShowCompleted').uncheck();

    // 上一月 / 下一月 / 今天
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    await page.locator('#calNextBtn').click();
    await expect(page.locator('#calTitle')).toHaveText(`${nextMonth.getFullYear()}年${nextMonth.getMonth() + 1}月`);
    await page.locator('#calTodayBtn').click();
    await expect(page.locator('#calTitle')).toHaveText(`${now.getFullYear()}年${now.getMonth() + 1}月`);

    // 选择另一个可见日期格子
    const targetDate = await page.evaluate((todayDate) => {
      return [...document.querySelectorAll('.calendar-cell[data-date]')]
        .map((el) => el.dataset.date)
        .find((date) => date !== todayDate);
    }, today);
    expect(targetDate).toBeTruthy();
    const targetCell = page.locator(`.calendar-cell[data-date="${targetDate}"]`);

    // 点击 + 新建：预填该日期
    await targetCell.locator('.calendar-cell-add').click();
    const newDialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(newDialog).toBeVisible();
    await expect(newDialog.getByLabel('截止日期')).toHaveValue(targetDate);
    await newDialog.getByRole('button', { name: '取消' }).click();
    await expect(newDialog).toBeHidden();

    // 拖拽未排期任务到日期格子 → 设置截止日期，可撤销
    const unscheduled = page.locator('.unscheduled-item').filter({ hasText: '未排期任务' });
    await expect(unscheduled).toBeVisible();
    await expect(unscheduled).toHaveAttribute('draggable', 'true');
    await unscheduled.dragTo(targetCell);
    await expect(page.getByRole('status').filter({ hasText: '已改期到' })).toBeVisible();
    let tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '未排期任务').dueDate).toBe(targetDate);
    await expect(page.locator('.unscheduled-item').filter({ hasText: '未排期任务' })).toHaveCount(0);
    await page.locator('.toast-undo').click();
    await expect(page.locator('.unscheduled-item').filter({ hasText: '未排期任务' })).toBeVisible();
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '未排期任务').dueDate).toBeNull();

    // 拖拽普通任务 chip 改期 → 保留原截止日期之外的信息，可撤销
    const sourceChip = todayCell.locator('.calendar-chip').filter({ hasText: '日程1' });
    await expect(sourceChip).toHaveAttribute('draggable', 'true');
    await sourceChip.dragTo(targetCell);
    await expect(page.getByRole('status').filter({ hasText: '已改期到' })).toBeVisible();
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '日程1').dueDate).toBe(targetDate);
    await page.locator('.toast-undo').click();
    await expect(page.locator(`.calendar-cell[data-date="${today}"] .calendar-chip`).filter({ hasText: '日程1' })).toBeVisible();
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '日程1').dueDate).toBe(today);

    // 项目筛选联动日历
    await page.locator('#calProjectFilter').selectOption({ label: '个人' });
    await expect(page.locator('.calendar-cell[data-date="' + today + '"] .calendar-chip')).toHaveCount(0);
    await expect(page.locator('#calProjectFilter')).toHaveValue('2');
  });

  test('任务模板：创建、校验、从模板新建、最近使用、编辑与删除', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    await openApp(page);

    // 打开模板管理
    await page.getByRole('button', { name: '更多新建方式' }).click();
    await page.getByRole('menuitem', { name: '管理模板' }).click();
    const templateDialog = page.getByRole('dialog', { name: '任务模板' });
    await expect(templateDialog).toBeVisible();
    await expect(templateDialog).toContainText('还没有模板');
    await templateDialog.getByRole('button', { name: '新建模板' }).click();

    // 必填校验
    await templateDialog.getByRole('button', { name: '保存模板' }).click();
    await expect(templateDialog.getByRole('alert')).toHaveText('请输入模板名称');

    await templateDialog.getByLabel('模板名称').fill('周报');
    await templateDialog.getByLabel('任务标题').fill('撰写周报');
    await templateDialog.getByLabel('备注').fill('整理本周进展');
    await templateDialog.getByLabel('所属项目').selectOption({ label: '工作' });
    await templateDialog.getByLabel('优先级').selectOption('high');
    const subInput = templateDialog.getByLabel('添加模板子任务');
    await subInput.fill('收集数据');
    await subInput.press('Enter');
    await subInput.fill('同步下周计划');
    await templateDialog.getByRole('button', { name: '添加', exact: true }).click();
    await expect(templateDialog.locator('#templateSubtaskCounter')).toHaveText('2/30');
    await templateDialog.getByRole('button', { name: '保存模板' }).click();
    await expect(templateDialog.getByRole('button', { name: '新建模板' })).toBeVisible();
    await expect(templateDialog.locator('.template-item')).toHaveCount(1);
    await expect(templateDialog.locator('.template-item')).toContainText('周报');
    await expect(templateDialog.locator('.template-item')).toContainText('2 项清单');

    // 从模板新建
    await templateDialog.getByRole('button', { name: '关闭对话框' }).click();
    await expect(templateDialog).toBeHidden();
    await page.getByRole('button', { name: '更多新建方式' }).click();
    await page.getByRole('menuitem', { name: '从模板新建' }).click();
    const picker = page.getByRole('dialog', { name: '从模板新建' });
    await expect(picker).toBeVisible();
    await picker.getByLabel('搜索模板').fill('不存在');
    await expect(picker).toContainText('没有找到匹配的模板');
    await picker.getByLabel('搜索模板').fill('周');
    const useTemplateBtn = picker.getByRole('button', { name: '使用模板：周报' });
    await expect(useTemplateBtn).toBeVisible();
    await expect(useTemplateBtn).toContainText('项目：工作 · 高优先级 · 2 项清单');
    await useTemplateBtn.click();
    await expect(picker).toBeHidden();

    const taskDialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(taskDialog).toBeVisible();
    await expect(taskDialog.getByLabel('任务标题')).toHaveValue('撰写周报');
    await expect(taskDialog.getByLabel('备注')).toHaveValue('整理本周进展');
    await expect(taskDialog.getByLabel('所属项目')).toHaveValue('1');
    await expect(taskDialog.getByLabel('优先级')).toHaveValue('high');
    await expect(taskDialog.getByLabel('截止日期')).toHaveValue('');
    await expect(taskDialog.locator('#taskSubtasksList .subtask-edit-row')).toHaveCount(2);
    await expect(taskDialog.locator('#taskSubtasksList input[type="checkbox"]:checked')).toHaveCount(0);
    await taskDialog.getByRole('button', { name: '创建任务' }).click();
    await expect(taskDialog).toBeHidden();

    const row = taskRow(page, '撰写周报');
    await expect(row).toBeVisible();
    await expect(row.locator('.task-notes')).toHaveText('整理本周进展');
    await expect(row.locator('.task-checklist-btn')).toHaveText('清单 0/2');
    await expect(row.locator('.priority-badge')).toHaveText('高优先级');

    // 编辑模板：不影响已创建任务
    await page.getByRole('button', { name: '更多新建方式' }).click();
    await page.getByRole('menuitem', { name: '管理模板' }).click();
    await expect(templateDialog).toBeVisible();
    await templateDialog.getByRole('button', { name: '编辑模板：周报' }).click();
    await templateDialog.getByLabel('模板名称').fill('周报模板');
    await templateDialog.getByLabel('任务标题').fill('撰写团队周报');
    await templateDialog.getByRole('button', { name: '保存模板' }).click();
    await expect(templateDialog.locator('.template-item')).toContainText('周报模板');
    await expect(taskRow(page, '撰写周报')).toBeVisible();
    await expect(taskRow(page, '撰写周报').locator('.task-checklist-btn')).toHaveText('清单 0/2');

    // 删除模板：先确认，不影响已创建任务
    await templateDialog.getByRole('button', { name: '删除模板：周报模板' }).click();
    const confirm = page.getByRole('dialog', { name: '删除模板' });
    await expect(confirm).toContainText('删除模板不会影响已创建的任务');
    await confirm.getByRole('button', { name: '删除模板', exact: true }).click();
    await expect(confirm).toBeHidden();
    await expect(templateDialog).toContainText('还没有模板');
    await templateDialog.getByRole('button', { name: '关闭对话框' }).click();
    await expect(templateDialog).toBeHidden();
    await expect(taskRow(page, '撰写周报')).toBeVisible();

    const templates = (await (await page.request.get('/api/templates')).json()).templates;
    expect(templates).toHaveLength(0);
  });

  test('数据与备份：下载 JSON/CSV、覆盖恢复替换现有数据、非法文件提示', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    const workId = await getProjectId(request, '工作');
    await createTask(request, { title: '导出任务', notes: '备份内容', projectId: workId, dueDate: dateOffset(1) });
    await openApp(page);

    await page.locator('#moreBtn').click();
    await page.getByRole('menuitem', { name: '数据与备份' }).click();
    const dialog = page.getByRole('dialog', { name: '数据与备份' });
    await expect(dialog).toBeVisible();

    // 下载 JSON 备份
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: '下载 JSON 备份' }).click(),
    ]);
    expect(jsonDownload.suggestedFilename()).toMatch(/^taskflow-backup-\d{8}-\d{4}\.json$/);
    const backupText = fs.readFileSync(await jsonDownload.path(), 'utf8');
    const backup = JSON.parse(backupText);
    expect(backup.app).toBe('taskflow');
    expect(backup.schemaVersion).toBe(2);
    expect(backup.data.tasks).toHaveLength(1);
    expect(backup.data.tasks[0].title).toBe('导出任务');
    expect(backup.data.projects).toHaveLength(3);

    // 下载 CSV
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: '下载任务 CSV' }).click(),
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(/^taskflow-tasks-\d{8}-\d{4}\.csv$/);
    const csvText = fs.readFileSync(await csvDownload.path(), 'utf8');
    expect(csvText.startsWith('\uFEFF任务标题,备注,项目,优先级,状态,截止日期,截止时间,重复规则,子任务摘要,创建时间,完成时间')).toBe(true);
    expect(csvText).toContain('导出任务');

    // 关闭弹窗，再修改数据
    await dialog.getByRole('button', { name: '关闭对话框' }).click();
    await expect(dialog).toBeHidden();
    await createTask(request, { title: '恢复后应消失', projectId: workId });
    await reloadApp(page);
    await expect(taskRow(page, '恢复后应消失')).toBeVisible();

    // 再次打开，测试非法文件与覆盖恢复
    await page.locator('#moreBtn').click();
    await page.getByRole('menuitem', { name: '数据与备份' }).click();
    await expect(dialog).toBeVisible();
    await dialog.locator('#importFileInput').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{bad json'),
    });
    await expect(dialog.locator('#importFileName')).toContainText('bad.json');
    await dialog.locator('#importConfirmCheck').check();
    await expect(dialog.getByRole('button', { name: '开始恢复' })).toBeEnabled();
    await dialog.getByRole('button', { name: '开始恢复' }).click();
    await expect(dialog.locator('#importError')).toHaveText('备份文件不是有效的 JSON');
    await expect(dialog).toBeVisible();

    // 选择合法备份：未勾选确认时按钮禁用
    await dialog.locator('#importFileInput').setInputFiles({
      name: 'taskflow-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(backupText),
    });
    await dialog.locator('#importConfirmCheck').uncheck();
    await expect(dialog.getByRole('button', { name: '开始恢复' })).toBeDisabled();
    await dialog.locator('#importConfirmCheck').check();
    await expect(dialog.getByRole('button', { name: '开始恢复' })).toBeEnabled();
    await dialog.getByRole('button', { name: '开始恢复' }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByRole('status').filter({ hasText: /恢复完成：3 个项目、1 个任务/ })).toBeVisible();
    await expect(taskRow(page, '导出任务')).toBeVisible();
    await expect(taskRow(page, '恢复后应消失')).toHaveCount(0);
    await expect(page.locator('#navAllCount')).toHaveText('1');
    const tasksAfter = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasksAfter).toHaveLength(1);
    expect(tasksAfter[0].title).toBe('导出任务');
    const projectsAfter = (await (await page.request.get('/api/projects')).json()).projects;
    expect(projectsAfter.map((p) => p.name)).toEqual(['工作', '个人', '学习']);
  });
});

test.describe('移动端日历', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('移动端切换日历后展示日程列表，并可新建任务', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    const workId = await getProjectId(request, '工作');
    const today = dateOffset(0);
    await createTask(request, { title: '移动端日历任务', projectId: workId, dueDate: today });
    await openApp(page);

    await page.locator('#menuBtn').click();
    await expect(page.locator('#sidebar')).toHaveClass(/open/);
    await page.locator('#navCalendarBtn').click();
    await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
    await expect(page.getByRole('heading', { level: 1, name: '日历' })).toBeVisible();
    await expect(page.locator('#calendarAgenda')).toBeVisible();
    await expect(page.locator('#calendarGridWrap')).toBeHidden();
    await expect(page.locator('#calendarAgenda')).toContainText('移动端日历任务');
    const agendaTask = page.locator('.agenda-task').filter({ hasText: '移动端日历任务' });
    await expect(agendaTask).toBeVisible();

    const todayAgenda = page.locator('.agenda-day').filter({ has: page.locator('.agenda-day-head.today') });
    await todayAgenda.locator('.agenda-day-add').click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('截止日期')).toHaveValue(today);
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toBeHidden();

    const noHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1
    );
    expect(noHorizontalScroll).toBe(true);
  });
});
