import { test, expect } from '@playwright/test';
import {
  resetData,
  openApp,
  reloadApp,
  createTask,
  getProjectId,
  taskRow,
  dateOffset,
} from '../../support/helpers.js';

test.describe('计划视图、子任务与重复任务', () => {
  test('智能日期视图：空状态、计数、范围与新建后自动切换', { tag: ['@smoke', '@regression'] }, async ({ page, request }) => {
    await resetData(request);
    await openApp(page);

    // 空状态
    await page.locator('#navTodayBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '今天' })).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('今天没有待办');
    await expect(page.locator('#emptyAction')).toHaveText('新建任务');

    await page.locator('#navUpcomingBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '即将到来' })).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('未来 7 天没有到期任务');

    await page.locator('#navOverdueBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '已逾期' })).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('没有逾期任务');

    // 准备数据
    const workId = await getProjectId(request, '工作');
    await createTask(request, { title: '逾期两天', projectId: workId, dueDate: dateOffset(-2) });
    await createTask(request, { title: '今天要做', projectId: workId, dueDate: dateOffset(0) });
    await createTask(request, { title: '今天已完成', projectId: workId, dueDate: dateOffset(0), completed: true });
    await createTask(request, { title: '明天要做', projectId: workId, dueDate: dateOffset(1), dueTime: '15:00' });
    await createTask(request, { title: '第七天到期', projectId: workId, dueDate: dateOffset(7) });
    await createTask(request, { title: '第八天到期', projectId: workId, dueDate: dateOffset(8) });
    await createTask(request, { title: '过去已完成', projectId: workId, dueDate: dateOffset(-3), completed: true });
    await reloadApp(page);

    // 计数：只统计未完成；已逾期不包含已完成
    await expect(page.locator('#navTodayCount')).toHaveText('1');
    await expect(page.locator('#navUpcomingCount')).toHaveText('2');
    await expect(page.locator('#navOverdueCount')).toHaveText('1');

    // 今天：未完成在前，已完成沉底
    await page.locator('#navTodayBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '今天' })).toBeVisible();
    await expect(page.locator('.task-title')).toHaveText(['今天要做', '今天已完成']);
    await expect(page.locator('#statTotal')).toHaveText('2');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(page.locator('#statCompleted')).toHaveText('1');
    await expect(page.locator('#resultCount')).toHaveText('共 2 个任务');

    // 即将到来：明天到第 7 天，不含今天与第 8 天；有时间排在前面
    await page.locator('#navUpcomingBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '即将到来' })).toBeVisible();
    await expect(page.locator('.task-title')).toHaveText(['明天要做', '第七天到期']);
    await expect(taskRow(page, '明天要做').locator('.due-badge')).toContainText('明天 15:00');
    await expect(taskRow(page, '第八天到期')).toHaveCount(0);
    await expect(page.locator('#statTotal')).toHaveText('2');

    // 已逾期：已完成的历史任务不进入
    await page.locator('#navOverdueBtn').click();
    await expect(page.locator('.task-title')).toHaveText(['逾期两天']);
    await expect(taskRow(page, '过去已完成')).toHaveCount(0);
    await expect(taskRow(page, '今天已完成')).toHaveCount(0);
    await expect(page.locator('#statOverdue')).toHaveText('1');

    // 在今天视图完成唯一待办：任务仍留在“全部”中沉底，侧边栏计数归零
    await page.locator('#navTodayBtn').click();
    await taskRow(page, '今天要做').getByRole('checkbox', { name: '标记「今天要做」为已完成' }).check();
    await expect(page.locator('#navTodayCount')).toHaveText('0');
    await expect(page.locator('.task-item.done .task-title')).toHaveText(['今天要做', '今天已完成']);

    // 在“今天”新建截止明天：自动切到目标任务所属项目并提示
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('今天视图里新建的明日任务');
    await dialog.getByLabel('截止日期').fill(dateOffset(1));
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '工作' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: '已切换到项目「工作」' })).toBeVisible();
    await expect(taskRow(page, '今天视图里新建的明日任务')).toBeVisible();
  });

  test('子任务：创建、内联勾选、全部完成提示、父任务确认与子任务搜索', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    await openApp(page);
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('准备发布');
    const subInput = dialog.getByLabel('添加子任务');
    await subInput.fill('写文案');
    await subInput.press('Enter');
    await subInput.fill('设计海报');
    await dialog.getByRole('button', { name: '添加', exact: true }).click();
    await expect(dialog.locator('#subtaskCounter')).toHaveText('2/30');
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();

    const row = taskRow(page, '准备发布');
    await expect(row).toBeVisible();
    const listBtn = row.locator('.task-checklist-btn');
    await expect(listBtn).toHaveText('清单 0/2');
    await expect(row).not.toHaveClass(/done/);

    // 展开并直接勾选子任务
    await listBtn.click();
    await expect(row.locator('.subtask-panel')).toBeVisible();
    await row.getByRole('checkbox', { name: '切换子任务：写文案' }).check();
    await expect(taskRow(page, '准备发布').locator('.task-checklist-btn')).toHaveText('清单 1/2');

    // 全部子任务完成不会自动完成父任务
    await taskRow(page, '准备发布').getByRole('checkbox', { name: '切换子任务：设计海报' }).check();
    await expect(taskRow(page, '准备发布').locator('.task-checklist-btn')).toHaveText('清单 2/2');
    await expect(taskRow(page, '准备发布').locator('.task-checklist-btn')).toHaveClass(/all-done/);
    await expect(taskRow(page, '准备发布')).not.toHaveClass(/done/);

    // 手动完成父任务（此时无未完成子任务，不弹确认）
    await taskRow(page, '准备发布').getByRole('checkbox', { name: '标记「准备发布」为已完成' }).click();
    await expect(taskRow(page, '准备发布')).toHaveClass(/done/);
    await expect(page.getByRole('dialog', { name: '完成任务' })).toHaveCount(0);

    // 取消完成父任务：子任务保持已完成
    await taskRow(page, '准备发布').getByRole('checkbox', { name: '标记「准备发布」为未完成' }).click();
    await expect(taskRow(page, '准备发布')).not.toHaveClass(/done/);
    await expect(page.locator('#taskList')).toContainText('清单 2/2');

    // 取消一个子任务后完成父任务：先确认，可取消
    await taskRow(page, '准备发布').getByRole('checkbox', { name: '切换子任务：设计海报' }).uncheck();
    await expect(taskRow(page, '准备发布').locator('.task-checklist-btn')).toHaveText('清单 1/2');
    await taskRow(page, '准备发布').getByRole('checkbox', { name: '标记「准备发布」为已完成' }).click();
    let confirm = page.getByRole('dialog', { name: '完成任务' });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('还有 1 个子任务未完成');
    await confirm.getByRole('button', { name: '取消' }).click();
    await expect(confirm).toBeHidden();
    await expect(taskRow(page, '准备发布')).not.toHaveClass(/done/);

    // 再确认：父子一起完成
    await taskRow(page, '准备发布').getByRole('checkbox', { name: '标记「准备发布」为已完成' }).click();
    confirm = page.getByRole('dialog', { name: '完成任务' });
    await confirm.getByRole('button', { name: '全部完成' }).click();
    await expect(confirm).toBeHidden();
    await expect(taskRow(page, '准备发布')).toHaveClass(/done/);
    await expect(taskRow(page, '准备发布').locator('.task-checklist-btn')).toHaveText('清单 2/2');
    await expect(page.locator('#statTotal')).toHaveText('1');

    // 搜索子任务标题可以找到父任务
    await page.getByRole('searchbox', { name: '搜索任务' }).fill('设计海报');
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');
    await expect(taskRow(page, '准备发布')).toBeVisible();
    const apiTasks = await (await page.request.get('/api/tasks')).json();
    expect(apiTasks.tasks[0].subtasks).toEqual([
      expect.objectContaining({ title: '写文案', completed: true }),
      expect.objectContaining({ title: '设计海报', completed: true }),
    ]);
  });

  test('重复任务：完成生成下一期、取消完成回滚、跳过本次与结束重复', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    await openApp(page);

    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('每周复盘');
    await dialog.getByLabel('截止日期').fill(dateOffset(0));
    await dialog.getByLabel('重复', { exact: true }).selectOption('weekly');
    await expect(dialog.locator('#repeatDetails')).toBeVisible();
    await expect(dialog.locator('#repeatWeekdays input:checked')).toHaveCount(1);
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();

    const activeRow = () => page.locator('.task-item:not(.done)').filter({ hasText: '每周复盘' });
    await expect(taskRow(page, '每周复盘')).toHaveCount(1);
    await expect(activeRow().locator('.task-repeat-badge')).toContainText('每周');

    // 完成当前期 → 生成下一期，日期 +7 天
    await activeRow().getByRole('checkbox', { name: '标记「每周复盘」为已完成' }).click();
    await expect(page.locator('.task-item')).toHaveCount(2);
    await expect(activeRow()).toHaveCount(1);
    let tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    let next = tasks.find((t) => !t.completed);
    expect(next.dueDate).toBe(dateOffset(7));
    expect(next.generatedFromId).toBe(tasks.find((t) => t.completed).id);

    // 取消完成历史期 → 自动回滚未编辑的下一期
    await page.getByRole('checkbox', { name: '标记「每周复盘」为未完成' }).click();
    await expect(page.locator('.task-item')).toHaveCount(1);
    await expect(page.getByRole('checkbox', { name: '标记「每周复盘」为已完成' })).toBeVisible();

    // 再完成 → 再生成下一期
    await page.getByRole('checkbox', { name: '标记「每周复盘」为已完成' }).click();
    await expect(page.locator('.task-item')).toHaveCount(2);
    await expect(activeRow()).toHaveCount(1);

    // 删除未完成的重复任务：选择「跳过本次」
    await activeRow().getByRole('button', { name: '删除任务：每周复盘' }).click();
    const choiceDialog = page.getByRole('dialog', { name: '如何处理本次任务？' });
    await expect(choiceDialog).toBeVisible();
    await choiceDialog.getByRole('button', { name: '跳过本次' }).click();
    await expect(choiceDialog).toBeHidden();
    await expect(activeRow()).toHaveCount(1);
    await expect(page.locator('.task-item')).toHaveCount(2);
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    next = tasks.find((t) => !t.completed);
    expect(next.dueDate).toBe(dateOffset(14));

    // 再删除并选择「删除本次并结束重复」
    await activeRow().getByRole('button', { name: '删除任务：每周复盘' }).click();
    await expect(choiceDialog).toBeVisible();
    await choiceDialog.getByRole('button', { name: '删除本次并结束重复' }).click();
    await expect(choiceDialog).toBeHidden();
    await expect(page.locator('.task-item')).toHaveCount(1);
    await expect(activeRow()).toHaveCount(0);
    await expect(taskRow(page, '每周复盘')).toHaveClass(/done/);
    await expect(page.getByRole('status').filter({ hasText: '任务已删除' })).toBeVisible();
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks).toHaveLength(1);
    expect(tasks[0].completed).toBe(true);

    // 刷新后仍是历史完成记录，不再有未完成期
    await reloadApp(page);
    await expect(page.locator('.task-item')).toHaveCount(1);
    await expect(page.locator('.task-item')).toHaveClass(/done/);
  });
});
