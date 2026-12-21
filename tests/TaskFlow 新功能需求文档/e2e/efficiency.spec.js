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

test.describe('快速录入、自定义视图与批量撤销', () => {
  test('快速添加：解析预览、字段落库、未知项目阻止、IME 保护与撤销', { tag: ['@smoke', '@regression'] }, async ({ page, request }) => {
    await resetData(request);
    await openApp(page);
    const input = page.locator('#quickAddInput');
    const preview = page.locator('#quickAddPreview');

    // 完整示例：明天下午3点前 提交周报 #工作 !高
    await input.fill('明天下午3点前 提交周报 #工作 !高');
    await expect(preview).toBeVisible();
    await expect(preview).toContainText('截止 明天 15:00');
    await expect(preview).toContainText('项目 工作');
    await expect(preview).toContainText('高优先级');
    await input.press('Enter');

    const reportRow = taskRow(page, '提交周报');
    await expect(reportRow).toBeVisible();
    await expect(reportRow.locator('.project-badge')).toHaveText('工作');
    await expect(reportRow.locator('.priority-badge')).toHaveText('高优先级');
    await expect(reportRow.locator('.due-badge')).toContainText('明天 15:00');
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();

    let tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    let report = tasks.find((t) => t.title === '提交周报');
    expect(report).toMatchObject({ dueDate: dateOffset(1), dueTime: '15:00', priority: 'high', reminderOffset: null });
    expect(report.project.name).toBe('工作');

    // 今天 + 时间 + 项目 + 提醒
    await input.fill('今天23:59 健身 #个人 提前30分钟提醒');
    await expect(preview).toContainText('截止 今天 23:59');
    await expect(preview).toContainText('项目 个人');
    await expect(preview).toContainText('提前 30 分钟');
    await input.press('Enter');
    const gymRow = taskRow(page, '健身');
    await expect(gymRow).toBeVisible();
    await expect(gymRow.locator('.project-badge')).toHaveText('个人');
    await expect(gymRow.locator('.due-badge')).toContainText('23:59');
    await expect(gymRow.locator('.task-reminder-badge')).toBeVisible();
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    const gym = tasks.find((t) => t.title === '健身');
    expect(gym).toMatchObject({ dueDate: dateOffset(0), dueTime: '23:59', reminderOffset: 30, priority: 'medium' });
    expect(gym.project.name).toBe('个人');

    // 未知项目：阻止提交
    await input.fill('#不存在 写方案');
    await expect(preview).toContainText('未找到项目“不存在”');
    await input.press('Enter');
    await expect(taskRow(page, '写方案')).toHaveCount(0);
    await expect(input).toHaveValue('#不存在 写方案');

    // 仅标题：默认项目「工作」、中优先级、无日期
    await input.fill('买牛奶');
    await expect(preview).toContainText('项目 工作');
    await expect(preview).toContainText('中优先级');
    await input.press('Enter');
    const milkRow = taskRow(page, '买牛奶');
    await expect(milkRow).toBeVisible();
    await expect(milkRow.locator('.project-badge')).toHaveText('工作');
    await expect(milkRow.locator('.priority-badge')).toHaveText('中优先级');
    await expect(milkRow.locator('.due-badge')).toHaveCount(0);

    // IME 组合输入期间按 Enter 不提交；结束后可正常提交
    await input.fill('今天 开会');
    await input.dispatchEvent('compositionstart');
    await input.press('Enter');
    await expect(taskRow(page, '开会')).toHaveCount(0);
    await input.dispatchEvent('compositionend');
    await input.press('Enter');
    await expect(taskRow(page, '开会')).toBeVisible();

    // 「每周一整理周报」不解析为日期或重复，完整保留为标题
    await input.fill('每周一整理周报');
    await expect(preview).not.toContainText('截止');
    await input.press('Enter');
    const weeklyTitleRow = taskRow(page, '每周一整理周报');
    await expect(weeklyTitleRow).toBeVisible();
    await expect(weeklyTitleRow.locator('.task-repeat-badge')).toHaveCount(0);
    await expect(weeklyTitleRow.locator('.due-badge')).toHaveCount(0);

    // 撤销最近一次快速添加
    await page.locator('.toast-undo').click();
    await expect(taskRow(page, '每周一整理周报')).toHaveCount(0);
    await expect(taskRow(page, '开会')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: '已撤销' })).toBeVisible();

    // 快速添加的任务可在编辑弹窗中继续完善
    await reportRow.getByRole('button', { name: '编辑任务：提交周报' }).click();
    const dialog = page.getByRole('dialog', { name: '编辑任务' });
    await expect(dialog.getByLabel('具体时间')).toHaveValue('15:00');
    await dialog.getByRole('button', { name: '取消' }).click();
  });

  test('自定义筛选视图：保存、刷新保持、已修改、还原、更新、重命名与删除', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    const workId = await getProjectId(request, '工作');
    const personalId = await getProjectId(request, '个人');
    const studyId = await getProjectId(request, '学习');
    await createTask(request, { title: '工作任务', projectId: workId, priority: 'high', dueDate: dateOffset(1) });
    await createTask(request, { title: '学习任务', projectId: studyId, priority: 'medium', dueDate: dateOffset(2) });
    await createTask(request, { title: '个人任务', projectId: personalId, priority: 'low' });
    await createTask(request, { title: '已完成工作', projectId: workId, priority: 'high', dueDate: dateOffset(1), completed: true });
    await openApp(page);

    await page.locator('#filterBtn').click();
    await expect(page.locator('#filterPanel')).toBeVisible();
    await page.getByRole('checkbox', { name: '筛选项目：工作' }).check();
    await page.getByRole('checkbox', { name: '筛选项目：学习' }).check();
    await page.getByRole('checkbox', { name: '筛选优先级：高' }).check();
    await page.getByRole('checkbox', { name: '筛选优先级：中' }).check();
    await page.locator('#dueFilterType').selectOption('upcoming');
    await page.getByRole('tab', { name: '进行中' }).click();
    await page.locator('#sortSelect').selectOption('due_asc');

    await expect(page.locator('.task-title')).toHaveText(['工作任务', '学习任务']);
    await expect(page.locator('#filterChips')).toContainText('项目：工作、学习');
    await expect(page.locator('#filterChips')).toContainText('优先级：高、中');
    await expect(page.locator('#filterChips')).toContainText('截止：即将到来');
    await expect(page.locator('#filterBadge')).toHaveText('3');

    // 保存为视图
    await page.locator('#saveViewBtn').click();
    const nameDialog = page.getByRole('dialog', { name: '保存为视图' });
    await expect(nameDialog).toBeVisible();
    await nameDialog.getByLabel('视图名称').fill('本周重点');
    await nameDialog.getByRole('button', { name: '保存视图' }).click();
    await expect(nameDialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '本周重点' })).toBeVisible();
    await expect(page.locator('#pageEyebrow')).toHaveText('自定义视图');
    const viewButton = page.getByRole('button', { name: '查看视图：本周重点' });
    await expect(viewButton).toBeVisible();
    await expect(viewButton.locator('.saved-view-count')).toHaveText('2');
    expect(page.url()).toContain('view=');

    // 刷新后保持当前视图、定义、状态 Tab 与排序
    await reloadApp(page);
    await expect(page.getByRole('heading', { level: 1, name: '本周重点' })).toBeVisible();
    await expect(page.locator('.task-title')).toHaveText(['工作任务', '学习任务']);
    await expect(page.locator('#sortSelect')).toHaveValue('due_asc');
    await expect(page.getByRole('tab', { name: '进行中' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#viewModBar')).toBeHidden();

    // 临时修改 → 出现「已修改」与「还原」
    await page.locator('#filterBtn').click();
    await page.getByRole('checkbox', { name: '筛选项目：学习' }).uncheck();
    await expect(page.locator('#viewModBar')).toBeVisible();
    await expect(page.locator('#viewModBar')).toContainText('已修改');
    await expect(page.locator('.task-title')).toHaveText(['工作任务']);
    await page.locator('#restoreViewBtn').click();
    await expect(page.locator('.task-title')).toHaveText(['工作任务', '学习任务']);
    await expect(page.locator('#viewModBar')).toBeHidden();

    // 修改后更新视图定义
    await page.locator('#filterBtn').click();
    await page.getByRole('checkbox', { name: '筛选项目：学习' }).uncheck();
    await page.locator('#updateViewBtn').click();
    await expect(page.getByRole('status').filter({ hasText: '视图已更新为当前筛选' })).toBeVisible();
    await expect(page.locator('#viewModBar')).toBeHidden();
    let views = (await (await page.request.get('/api/views')).json()).views;
    expect(views[0].definition.projectIds).toEqual([workId]);
    await reloadApp(page);
    await expect(page.locator('.task-title')).toHaveText(['工作任务']);

    // 重命名
    await page.getByRole('button', { name: '视图操作：本周重点' }).click();
    await page.locator('.view-menu').getByRole('menuitem', { name: '重命名' }).click();
    const renameDialog = page.getByRole('dialog', { name: '重命名视图' });
    await renameDialog.getByLabel('视图名称').fill('工作重点');
    await renameDialog.getByRole('button', { name: '保存名称' }).click();
    await expect(renameDialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '工作重点' })).toBeVisible();
    await expect(page.getByRole('button', { name: '查看视图：工作重点' })).toBeVisible();

    // 删除视图不删除任务
    await page.getByRole('button', { name: '视图操作：工作重点' }).click();
    await page.locator('.view-menu').getByRole('menuitem', { name: '删除视图' }).click();
    const deleteDialog = page.getByRole('dialog', { name: '删除视图' });
    await expect(deleteDialog).toContainText('删除视图不会删除任何任务');
    await deleteDialog.getByRole('button', { name: '删除视图', exact: true }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.getByRole('button', { name: '查看视图：工作重点' })).toHaveCount(0);
    expect(page.url()).not.toContain('view=');
    expect((await (await page.request.get('/api/tasks')).json()).tasks).toHaveLength(4);
  });

  test('自定义视图空状态：提供清除筛选与编辑视图入口', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    await createTask(request, { title: '低优先级个人任务', projectId: 2, priority: 'low' });
    const res = await request.post('/api/views', {
      data: { name: '空视图', definition: { projectIds: [3], priorities: ['high'], status: 'active' } },
    });
    const { view } = await res.json();
    await page.goto(`/?view=${view.id}`);
    await expect(page.locator('#loadingState')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '空视图' })).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('当前视图没有符合条件的任务');
    await expect(page.locator('#emptyAction')).toHaveText('清除筛选');
    await expect(page.locator('#emptyActionSecondary')).toHaveText('编辑视图');
    await page.locator('#emptyActionSecondary').click();
    await expect(page.locator('#filterPanel')).toBeVisible();
  });

  test('批量操作与撤销：选择、完成确认、全选、移动、优先级、删除与清除已完成', { tag: '@regression' }, async ({ page, request }) => {
    await resetData(request);
    const workId = await getProjectId(request, '工作');
    await createTask(request, {
      title: '任务A',
      projectId: workId,
      priority: 'high',
      subtasks: [{ title: 'A1' }, { title: 'A2' }],
    });
    await createTask(request, { title: '任务B', projectId: workId, priority: 'medium' });
    await createTask(request, { title: '任务C', projectId: workId, priority: 'low' });
    await openApp(page);

    const enterBatch = async () => {
      await page.locator('#batchManageBtn').click();
      await expect(page.locator('#batchBar')).toBeVisible();
    };

    // 批量完成（A 有未完成子任务 → 汇总确认一次）
    await enterBatch();
    await page.getByRole('checkbox', { name: '选择任务：任务A' }).check();
    await page.getByRole('checkbox', { name: '选择任务：任务B' }).check();
    await expect(page.locator('#batchCount')).toHaveText('已选 2 项');
    await page.locator('#batchBar').getByRole('button', { name: '标记完成' }).click();
    const confirm = page.getByRole('dialog', { name: '批量完成任务' });
    await expect(confirm).toContainText('2 个子任务未完成');
    await confirm.getByRole('button', { name: '取消' }).click();
    await expect(confirm).toBeHidden();
    await expect(taskRow(page, '任务A')).not.toHaveClass(/done/);

    await page.locator('#batchBar').getByRole('button', { name: '标记完成' }).click();
    await page.getByRole('dialog', { name: '批量完成任务' }).getByRole('button', { name: '全部完成' }).click();
    await expect(page.locator('#batchBar')).toBeHidden();
    await expect(taskRow(page, '任务A')).toHaveClass(/done/);
    await expect(taskRow(page, '任务B')).toHaveClass(/done/);
    await expect(page.locator('.toast-undo')).toBeVisible();
    let tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '任务A').subtasks.every((st) => st.completed)).toBe(true);

    // 撤销批量完成：任务与子任务状态全部恢复
    await page.locator('.toast-undo').click();
    await expect(taskRow(page, '任务A')).not.toHaveClass(/done/);
    await expect(taskRow(page, '任务B')).not.toHaveClass(/done/);
    tasks = (await (await page.request.get('/api/tasks')).json()).tasks;
    expect(tasks.find((t) => t.title === '任务A').subtasks.some((st) => st.completed)).toBe(false);

    // 全选当前列表 / 取消全选
    await enterBatch();
    await page.locator('#batchSelectAllBtn').click();
    await expect(page.locator('#batchCount')).toHaveText('已选 3 项');
    await expect(page.locator('.select-task:checked')).toHaveCount(3);
    await expect(page.locator('#batchSelectAllBtn')).toHaveText('取消全选');
    await page.locator('#batchSelectAllBtn').click();
    await expect(page.locator('#batchCount')).toHaveText('已选 0 项');

    // 批量移动 → 撤销
    await page.getByRole('checkbox', { name: '选择任务：任务A' }).check();
    await page.getByRole('checkbox', { name: '选择任务：任务B' }).check();
    await page.locator('#batchMoveProject').selectOption({ label: '个人' });
    await expect(page.locator('#batchBar')).toBeHidden();
    await expect(taskRow(page, '任务A').locator('.project-badge')).toHaveText('个人');
    await expect(taskRow(page, '任务B').locator('.project-badge')).toHaveText('个人');
    await page.locator('.toast-undo').click();
    await expect(taskRow(page, '任务A').locator('.project-badge')).toHaveText('工作');

    // 批量修改优先级 → 撤销
    await enterBatch();
    await page.getByRole('checkbox', { name: '选择任务：任务A' }).check();
    await page.getByRole('checkbox', { name: '选择任务：任务B' }).check();
    await page.locator('#batchPriority').selectOption('high');
    await expect(taskRow(page, '任务B').locator('.priority-badge')).toHaveText('高优先级');
    await page.locator('.toast-undo').click();
    await expect(taskRow(page, '任务B').locator('.priority-badge')).toHaveText('中优先级');
    await expect(taskRow(page, '任务C').locator('.priority-badge')).toHaveText('低优先级');

    // 批量删除 → 撤销
    await enterBatch();
    await page.getByRole('checkbox', { name: '选择任务：任务A' }).check();
    await page.getByRole('checkbox', { name: '选择任务：任务B' }).check();
    await page.locator('#batchBar').getByRole('button', { name: '删除', exact: true }).click();
    await expect(page.getByRole('dialog', { name: '批量删除任务' })).toHaveCount(0);
    await expect(taskRow(page, '任务A')).toHaveCount(0);
    await expect(taskRow(page, '任务B')).toHaveCount(0);
    await page.locator('.toast-undo').click();
    await expect(taskRow(page, '任务A')).toBeVisible();
    await expect(taskRow(page, '任务B')).toBeVisible();

    // 清除已完成：保留二次确认，确认后撤销恢复
    await taskRow(page, '任务C').getByRole('checkbox', { name: '标记「任务C」为已完成' }).check();
    await expect(taskRow(page, '任务C')).toHaveClass(/done/);
    await page.locator('#clearCompletedBtn').click();
    const clearDialog = page.getByRole('dialog', { name: '清除已完成任务' });
    await expect(clearDialog).toBeVisible();
    await clearDialog.getByRole('button', { name: '确认清除' }).click();
    await expect(clearDialog).toBeHidden();
    await expect(taskRow(page, '任务C')).toHaveCount(0);
    await expect(page.locator('#statTotal')).toHaveText('2');
    await expect(page.locator('.toast-undo')).toBeVisible();
    await page.locator('.toast-undo').click();
    await expect(taskRow(page, '任务C')).toBeVisible();
    await expect(taskRow(page, '任务C')).toHaveClass(/done/);
    await expect(page.locator('#statTotal')).toHaveText('3');
  });
});
