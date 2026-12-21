import { test, expect } from '@playwright/test';
import {
  resetData,
  openApp,
  reloadApp,
  createTask,
  getProjectId,
  taskRow,
  projectItem,
  dateOffset,
} from '../../support/helpers.js';

test.describe('任务核心流程', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  test('首次访问展示空状态、默认项目与零统计', { tag: ['@smoke', '@regression'] }, async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('还没有任务');
    await expect(page.locator('#emptyAction')).toHaveText('新建第一个任务');
    await expect(page.locator('#taskList')).toBeHidden();
    await expect(page.locator('#loadingState')).toBeHidden();

    for (const name of ['工作', '个人', '学习']) {
      await expect(page.getByRole('button', { name: `查看项目：${name}` })).toBeVisible();
      await expect(projectItem(page, name).locator('.project-count')).toHaveText('0');
    }

    await expect(page.locator('#navAllCount')).toHaveText('0');
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.locator('#statActive')).toHaveText('0');
    await expect(page.locator('#statCompleted')).toHaveText('0');
    await expect(page.locator('#statOverdue')).toHaveText('0');
    await expect(page.locator('#progressText')).toHaveText('0%');
    await expect(page.locator('#clearCompletedBtn')).toBeDisabled();
    await expect(page.getByRole('tab', { name: '全部' })).toHaveAttribute('aria-selected', 'true');
  });

  test('创建任务：完整信息入库、实时统计并在刷新后保留', { tag: ['@smoke', '@regression'] }, async ({ page }) => {
    const dueDate = dateOffset(1);

    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('任务标题')).toBeFocused();

    await dialog.getByLabel('任务标题').fill('撰写季度复盘报告');
    await expect(dialog.locator('#titleCounter')).toHaveText('8/100');
    await dialog.getByLabel('备注').fill('整理 Q4 数据与下季度目标');
    await dialog.getByLabel('所属项目').selectOption({ label: '工作' });
    await dialog.getByLabel('优先级').selectOption('high');
    await dialog.getByLabel('截止日期').fill(dueDate);
    await dialog.getByRole('button', { name: '创建任务' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: '任务已创建' })).toBeVisible();

    const row = taskRow(page, '撰写季度复盘报告');
    await expect(row).toBeVisible();
    await expect(row.locator('.task-notes')).toHaveText('整理 Q4 数据与下季度目标');
    await expect(row.locator('.project-badge')).toHaveText('工作');
    await expect(row.locator('.priority-badge')).toHaveText('高优先级');
    await expect(row.locator('.due-badge')).toContainText('明天到期');

    await expect(page.locator('#statTotal')).toHaveText('1');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(page.locator('#statCompleted')).toHaveText('0');
    await expect(page.locator('#statActiveSub')).toHaveText('暂无今日到期');
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');
    await expect(projectItem(page, '工作').locator('.project-count')).toHaveText('1');
    await expect(page.locator('#navAllCount')).toHaveText('1');
    await expect(page.locator('#emptyState')).toBeHidden();

    // 刷新页面后，数据从 SQLite 重新读取，任务仍然存在
    await reloadApp(page);
    await expect(row).toBeVisible();
    await expect(row.locator('.task-notes')).toHaveText('整理 Q4 数据与下季度目标');
    await expect(page.locator('#statTotal')).toHaveText('1');
    await expect(page.locator('#emptyState')).toBeHidden();

    // 直接查询 API 核对落库字段
    const res = await page.request.get('/api/tasks');
    expect(res.ok()).toBeTruthy();
    const data = await res.json();
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0]).toMatchObject({
      title: '撰写季度复盘报告',
      notes: '整理 Q4 数据与下季度目标',
      priority: 'high',
      dueDate,
      completed: false,
      project: { name: '工作' },
    });
  });

  test('表单校验：空标题与纯空格被拦截，Escape 可关闭对话框', { tag: '@regression' }, async ({ page }) => {
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(dialog).toBeVisible();

    // 空标题
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('请输入任务标题');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('任务标题')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByLabel('任务标题')).toBeFocused();

    // 纯空格
    await dialog.getByLabel('任务标题').fill('   ');
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('请输入任务标题');
    await expect(dialog).toBeVisible();

    // 重新输入后错误提示自动消失
    await dialog.getByLabel('任务标题').fill('有效标题');
    await expect(dialog.getByRole('alert')).toBeHidden();
    await expect(dialog.getByLabel('任务标题')).not.toHaveAttribute('aria-invalid', 'true');

    // Escape 关闭对话框，且不会创建任何任务
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#taskList')).toBeHidden();

    const res = await page.request.get('/api/tasks');
    const data = await res.json();
    expect(data.tasks).toHaveLength(0);
  });

  test('编辑与删除任务：修改字段、直接删除与 5 秒撤销', { tag: '@regression' }, async ({ page, request }) => {
    const workId = await getProjectId(request, '工作');
    const personalId = await getProjectId(request, '个人');
    const dueDate = dateOffset(3);
    await createTask(request, {
      title: '旧标题',
      notes: '旧备注',
      projectId: workId,
      priority: 'low',
      dueDate,
    });
    await reloadApp(page);

    const row = taskRow(page, '旧标题');
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: '编辑任务：旧标题' }).click();

    const dialog = page.getByRole('dialog', { name: '编辑任务' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('任务标题')).toHaveValue('旧标题');
    await expect(dialog.getByLabel('备注')).toHaveValue('旧备注');
    await expect(dialog.getByLabel('所属项目')).toHaveValue(String(workId));
    await expect(dialog.getByLabel('优先级')).toHaveValue('low');
    await expect(dialog.getByLabel('截止日期')).toHaveValue(dueDate);

    await dialog.getByLabel('任务标题').fill('新标题');
    await dialog.getByLabel('备注').fill('新备注');
    await dialog.getByLabel('所属项目').selectOption({ label: '个人' });
    await dialog.getByLabel('优先级').selectOption('high');
    await dialog.getByLabel('截止日期').fill('');
    await dialog.getByRole('button', { name: '保存修改' }).click();
    await expect(dialog).toBeHidden();

    const updatedRow = taskRow(page, '新标题');
    await expect(updatedRow).toBeVisible();
    await expect(taskRow(page, '旧标题')).toHaveCount(0);
    await expect(updatedRow.locator('.task-notes')).toHaveText('新备注');
    await expect(updatedRow.locator('.project-badge')).toHaveText('个人');
    await expect(updatedRow.locator('.priority-badge')).toHaveText('高优先级');
    await expect(updatedRow.locator('.due-badge')).toHaveCount(0);
    await expect(projectItem(page, '工作').locator('.project-count')).toHaveText('0');
    await expect(projectItem(page, '个人').locator('.project-count')).toHaveText('1');

    // 编辑时清空标题也会被拦截
    await updatedRow.getByRole('button', { name: '编辑任务：新标题' }).click();
    const editDialog = page.getByRole('dialog', { name: '编辑任务' });
    await editDialog.getByLabel('任务标题').fill('   ');
    await editDialog.getByRole('button', { name: '保存修改' }).click();
    await expect(editDialog.getByRole('alert')).toHaveText('请输入任务标题');
    await editDialog.getByRole('button', { name: '取消' }).click();
    await expect(editDialog).toBeHidden();
    await expect(taskRow(page, '新标题')).toBeVisible();

    // 删除：不再弹确认框，直接删除并在 5 秒内提供撤销
    await taskRow(page, '新标题').getByRole('button', { name: '删除任务：新标题' }).click();
    await expect(page.getByRole('dialog', { name: '删除任务' })).toHaveCount(0);
    await expect(taskRow(page, '新标题')).toHaveCount(0);
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('还没有任务');
    const undoBtn = page.locator('.toast-undo');
    await expect(undoBtn).toBeVisible();
    await undoBtn.click();
    await expect(taskRow(page, '新标题')).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('1');
    expect((await (await page.request.get('/api/tasks')).json()).tasks).toHaveLength(1);

    // 再删除并等待撤销窗口过期，刷新后仍为空
    await taskRow(page, '新标题').getByRole('button', { name: '删除任务：新标题' }).click();
    await expect(taskRow(page, '新标题')).toHaveCount(0);
    await expect(page.locator('.toast-undo')).toHaveCount(0, { timeout: 8000 });
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.locator('#statActive')).toHaveText('0');
    await expect(page.locator('#emptyState')).toBeVisible();
    await reloadApp(page);
    await expect(taskRow(page, '新标题')).toHaveCount(0);
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(projectItem(page, '个人').locator('.project-count')).toHaveText('0');

    // 确认已从 API 删除
    const res = await page.request.get('/api/tasks');
    expect((await res.json()).tasks).toHaveLength(0);
  });

  test('完成状态：勾选/取消、按状态筛选与清除已完成', { tag: ['@smoke', '@regression'] }, async ({ page, request }) => {
    const workId = await getProjectId(request, '工作');
    await createTask(request, { title: '任务A', projectId: workId, priority: 'high' });
    await createTask(request, { title: '任务B', projectId: workId, priority: 'medium' });
    await createTask(request, { title: '任务C', projectId: workId, priority: 'low' });
    await reloadApp(page);

    await expect(page.locator('#statTotal')).toHaveText('3');
    await expect(page.locator('#statActive')).toHaveText('3');
    await expect(page.locator('#statCompleted')).toHaveText('0');

    // 勾选任务 B 为已完成
    const rowB = taskRow(page, '任务B');
    await rowB.getByRole('checkbox', { name: '标记「任务B」为已完成' }).check();
    await expect(rowB.getByRole('checkbox', { name: '标记「任务B」为未完成' })).toBeChecked();
    await expect(rowB).toHaveClass(/done/);
    await expect(page.locator('#statActive')).toHaveText('2');
    await expect(page.locator('#statCompleted')).toHaveText('1');
    await expect(page.locator('#statCompletedSub')).toHaveText('完成率 33%');
    await expect(page.locator('#progressText')).toHaveText('33%');
    await expect(page.locator('#clearCompletedBtn')).toBeEnabled();
    await expect(page.locator('#clearCompletedBtn')).toContainText('(1)');

    // 已完成筛选
    await page.getByRole('tab', { name: '已完成' }).click();
    await expect(taskRow(page, '任务B')).toBeVisible();
    await expect(taskRow(page, '任务A')).toHaveCount(0);
    await expect(taskRow(page, '任务C')).toHaveCount(0);
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');

    // 在已完成筛选下取消完成，行消失并展示空状态
    await taskRow(page, '任务B').getByRole('checkbox', { name: '标记「任务B」为未完成' }).uncheck();
    await expect(taskRow(page, '任务B')).toHaveCount(0);
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('还没有已完成的任务');
    await expect(page.locator('#statActive')).toHaveText('3');
    await expect(page.locator('#statCompleted')).toHaveText('0');
    await expect(page.locator('#clearCompletedBtn')).toBeDisabled();

    // 进行中筛选显示全部三个
    await page.getByRole('tab', { name: '进行中' }).click();
    for (const title of ['任务A', '任务B', '任务C']) {
      await expect(taskRow(page, title)).toBeVisible();
    }

    // 回到全部，完成任务 B 和 C
    await page.getByRole('tab', { name: '全部' }).click();
    await taskRow(page, '任务B').getByRole('checkbox', { name: '标记「任务B」为已完成' }).check();
    await expect(taskRow(page, '任务B').getByRole('checkbox', { name: '标记「任务B」为未完成' })).toBeChecked();
    await taskRow(page, '任务C').getByRole('checkbox', { name: '标记「任务C」为已完成' }).check();
    await expect(taskRow(page, '任务C').getByRole('checkbox', { name: '标记「任务C」为未完成' })).toBeChecked();
    await expect(page.locator('#statCompleted')).toHaveText('2');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(page.locator('#clearCompletedBtn')).toContainText('(2)');

    // 清除已完成：先取消
    await page.getByRole('button', { name: /^清除已完成/ }).click();
    const confirm = page.getByRole('dialog', { name: '清除已完成任务' });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('2 个已完成任务');
    await confirm.getByRole('button', { name: '取消' }).click();
    await expect(confirm).toBeHidden();
    await expect(page.locator('#statCompleted')).toHaveText('2');

    // 清除已完成：再确认
    await page.getByRole('button', { name: /^清除已完成/ }).click();
    await page
      .getByRole('dialog', { name: '清除已完成任务' })
      .getByRole('button', { name: '确认清除' })
      .click();
    await expect(confirm).toBeHidden();
    await expect(page.locator('#statCompleted')).toHaveText('0');
    await expect(page.locator('#statTotal')).toHaveText('1');
    await expect(taskRow(page, '任务A')).toBeVisible();
    await expect(taskRow(page, '任务B')).toHaveCount(0);
    await expect(taskRow(page, '任务C')).toHaveCount(0);
    await expect(page.locator('#clearCompletedBtn')).toBeDisabled();

    // 刷新后结果保持
    await reloadApp(page);
    await expect(taskRow(page, '任务A')).toBeVisible();
    await expect(taskRow(page, '任务B')).toHaveCount(0);
    await expect(page.locator('#statTotal')).toHaveText('1');
    await expect(page.locator('#statCompleted')).toHaveText('0');
  });

  test('在空筛选视图下新建任务：自动重置筛选并立即展示新任务', { tag: '@regression' }, async ({ page }) => {
    // 1. 搜索无结果时新建：清空搜索词
    await page.getByRole('searchbox', { name: '搜索任务' }).fill('找不到');
    await expect(page.locator('#emptyTitle')).toHaveText('没有找到匹配的任务');
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    let dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('从搜索空状态创建的任务');
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('searchbox', { name: '搜索任务' })).toHaveValue('');
    await expect(taskRow(page, '从搜索空状态创建的任务')).toBeVisible();
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');

    // 2. “已完成”视图下新建：回到“全部”，新任务可见
    await page.getByRole('tab', { name: '已完成' }).click();
    await expect(page.locator('#emptyTitle')).toHaveText('还没有已完成的任务');
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('从已完成视图创建的任务');
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('tab', { name: '全部' })).toHaveAttribute('aria-selected', 'true');
    await expect(taskRow(page, '从已完成视图创建的任务')).toBeVisible();
    await expect(taskRow(page, '从搜索空状态创建的任务')).toBeVisible();
    await expect(page.locator('#resultCount')).toHaveText('共 2 个任务');

    // 3. 优先级筛选无结果时新建：重置优先级为“全部”
    await page.getByLabel('按优先级筛选').selectOption('high');
    await expect(page.locator('#emptyTitle')).toHaveText('没有符合条件的任务');
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('从优先级筛选创建的任务');
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel('按优先级筛选')).toHaveValue('all');
    await expect(page.locator('#resultCount')).toHaveText('共 3 个任务');
    for (const title of ['从搜索空状态创建的任务', '从已完成视图创建的任务', '从优先级筛选创建的任务']) {
      await expect(taskRow(page, title)).toBeVisible();
    }
  });

  test('截止日期：今天到期 / 已逾期徽标与逾期统计随完成状态更新', { tag: '@regression' }, async ({ page, request }) => {
    const workId = await getProjectId(request, '工作');
    await createTask(request, { title: '逾期的报告', projectId: workId, dueDate: dateOffset(-2) });
    await createTask(request, { title: '今天要交的作业', projectId: workId, dueDate: dateOffset(0) });
    await createTask(request, { title: '没有截止日期的任务', projectId: workId });
    await reloadApp(page);

    const overdueRow = taskRow(page, '逾期的报告');
    await expect(overdueRow.locator('.due-badge')).toHaveClass(/overdue/);
    await expect(overdueRow.locator('.due-badge')).toContainText('已逾期');

    const todayRow = taskRow(page, '今天要交的作业');
    await expect(todayRow.locator('.due-badge')).toHaveClass(/today/);
    await expect(todayRow.locator('.due-badge')).toContainText('今天到期');

    await expect(taskRow(page, '没有截止日期的任务').locator('.due-badge')).toHaveCount(0);

    await expect(page.locator('#statOverdue')).toHaveText('1');
    await expect(page.locator('#statOverdueSub')).toHaveText('需要尽快处理');
    await expect(page.locator('#statActiveSub')).toHaveText('1 个今日到期');
    await expect(page.locator('.stat-card[data-kind="overdue"]')).toHaveClass(/is-alert/);

    // 完成逾期任务后，不再计入逾期
    await overdueRow.getByRole('checkbox', { name: '标记「逾期的报告」为已完成' }).check();
    await expect(page.locator('#statOverdue')).toHaveText('0');
    await expect(page.locator('#statOverdueSub')).toHaveText('没有逾期任务');
    await expect(page.locator('.stat-card[data-kind="overdue"]')).not.toHaveClass(/is-alert/);
    await expect(page.locator('#statCompleted')).toHaveText('1');

    const doneRow = taskRow(page, '逾期的报告');
    await expect(doneRow).toHaveClass(/done/);
    await expect(doneRow.locator('.due-badge')).not.toHaveClass(/overdue/);
    await expect(doneRow.locator('.due-badge')).toContainText('截止');

    // 今日到期的任务完成前后都保留“今天到期”语义
    await expect(todayRow.locator('.due-badge')).toContainText('今天到期');
  });
});
