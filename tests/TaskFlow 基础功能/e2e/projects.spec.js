import { test, expect } from '@playwright/test';
import {
  resetData,
  openApp,
  reloadApp,
  createTask,
  getProjectId,
  taskRow,
  projectItem,
} from '../../support/helpers.js';

test.describe('项目管理与项目视图', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  test('创建项目后自动切换，在项目内新建任务并编辑项目', { tag: ['@smoke', '@regression'] }, async ({ page }) => {
    await page.getByRole('button', { name: '新建项目' }).click();
    const dialog = page.getByRole('dialog', { name: '新建项目' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('项目名称').fill('市场推广');
    await dialog.getByRole('radio', { name: '玫红' }).check();
    await expect(dialog.getByRole('radio', { name: '玫红' })).toBeChecked();
    await dialog.getByRole('button', { name: '创建项目' }).click();
    await expect(dialog).toBeHidden();

    // 创建后自动进入新项目视图
    await expect(page.getByRole('heading', { level: 1, name: '市场推广' })).toBeVisible();
    await expect(page.locator('#pageEyebrow')).toHaveText('项目视图');
    const projectButton = page.getByRole('button', { name: '查看项目：市场推广' });
    await expect(projectButton).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('还没有任务');
    await expect(page.locator('#emptyText')).toContainText('市场推广');
    await expect(page.locator('#emptyAction')).toHaveText('新建第一个任务');
    await expect(projectItem(page, '市场推广').locator('.project-count')).toHaveText('0');

    // 空状态按钮打开任务对话框，默认选中当前项目
    await page.locator('#emptyAction').click();
    const taskDialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(taskDialog).toBeVisible();
    await expect(taskDialog.getByLabel('所属项目').locator('option:checked')).toHaveText('市场推广');
    await taskDialog.getByLabel('任务标题').fill('发布新品预告');
    await taskDialog.getByRole('button', { name: '创建任务' }).click();
    await expect(taskDialog).toBeHidden();

    const row = taskRow(page, '发布新品预告');
    await expect(row).toBeVisible();
    await expect(row.locator('.project-badge')).toHaveText('市场推广');
    await expect(page.locator('#statTotal')).toHaveText('1');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(projectItem(page, '市场推广').locator('.project-count')).toHaveText('1');
    await expect(page.locator('#progressLabel')).toHaveText('市场推广 · 完成进度');

    // 编辑项目名称与颜色
    await page.getByRole('button', { name: '编辑项目：市场推广' }).click();
    const editDialog = page.getByRole('dialog', { name: '编辑项目' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel('项目名称')).toHaveValue('市场推广');
    await expect(editDialog.getByRole('radio', { name: '玫红' })).toBeChecked();
    await editDialog.getByLabel('项目名称').fill('品牌营销');
    await editDialog.getByRole('radio', { name: '天空蓝' }).check();
    await editDialog.getByRole('button', { name: '保存修改' }).click();
    await expect(editDialog).toBeHidden();

    await expect(page.getByRole('heading', { level: 1, name: '品牌营销' })).toBeVisible();
    await expect(page.getByRole('button', { name: '查看项目：品牌营销' })).toHaveAttribute(
      'aria-current',
      'true'
    );
    await expect(page.getByRole('button', { name: '查看项目：市场推广' })).toHaveCount(0);
    await expect(taskRow(page, '发布新品预告').locator('.project-badge')).toHaveText('品牌营销');
    await expect(page.locator('#progressLabel')).toHaveText('品牌营销 · 完成进度');

    // 回到所有任务仍能看到该任务
    await page.getByRole('button', { name: /^所有任务/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.locator('#pageEyebrow')).toHaveText('任务总览');
    await expect(taskRow(page, '发布新品预告')).toBeVisible();
    await expect(taskRow(page, '发布新品预告').locator('.project-badge')).toHaveText('品牌营销');

    // 通过 API 核对颜色已更新
    const res = await page.request.get('/api/projects');
    const { projects } = await res.json();
    const updated = projects.find((p) => p.name === '品牌营销');
    expect(updated).toMatchObject({ color: '#0ea5e9', taskCount: 1, activeCount: 1 });
  });

  test('在项目视图新建任务时改选其他项目，保存后自动切到目标任务所属项目', { tag: '@regression' }, async ({ page }) => {
    await page.getByRole('button', { name: '查看项目：个人' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '个人' })).toBeVisible();

    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(dialog.getByLabel('所属项目').locator('option:checked')).toHaveText('个人');
    await dialog.getByLabel('任务标题').fill('跨项目任务');
    await dialog.getByLabel('所属项目').selectOption({ label: '学习' });
    await dialog.getByRole('button', { name: '创建任务' }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByRole('heading', { level: 1, name: '学习' })).toBeVisible();
    await expect(page.getByRole('button', { name: '查看项目：学习' })).toHaveAttribute(
      'aria-current',
      'true'
    );
    const row = taskRow(page, '跨项目任务');
    await expect(row).toBeVisible();
    await expect(row.locator('.project-badge')).toHaveText('学习');
    await expect(projectItem(page, '个人').locator('.project-count')).toHaveText('0');
    await expect(projectItem(page, '学习').locator('.project-count')).toHaveText('1');
    await expect(page.locator('#statTotal')).toHaveText('1');
  });

  test('项目名称重复或为空时给出错误提示', { tag: '@regression' }, async ({ page, request }) => {
    const res = await request.post('/api/projects', { data: { name: '市场推广', color: '#ec4899' } });
    expect(res.status()).toBe(201);
    await reloadApp(page);

    await page.getByRole('button', { name: '新建项目' }).click();
    const dialog = page.getByRole('dialog', { name: '新建项目' });

    // 空名称
    await dialog.getByRole('button', { name: '创建项目' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('请输入项目名称');
    await expect(dialog.getByLabel('项目名称')).toHaveAttribute('aria-invalid', 'true');

    // 重名（前后端共同校验，服务端返回 409 文案）
    await dialog.getByLabel('项目名称').fill('市场推广');
    await dialog.getByRole('button', { name: '创建项目' }).click();
    await expect(dialog.getByRole('alert')).toContainText('已存在名为「市场推广」的项目');
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('项目名称').fill('市场推广 2');
    await expect(dialog.getByRole('alert')).toBeHidden();
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toBeHidden();

    const projectsRes = await page.request.get('/api/projects');
    const { projects } = await projectsRes.json();
    expect(projects.map((p) => p.name)).toEqual(['工作', '个人', '学习', '市场推广']);
  });

  test('删除项目：先取消，再确认并级联删除项目内任务', { tag: '@regression' }, async ({ page, request }) => {
    const res = await request.post('/api/projects', { data: { name: '临时项目', color: '#ec4899' } });
    const { project } = await res.json();
    await createTask(request, { title: '临时任务', projectId: project.id });
    await reloadApp(page);

    await page.getByRole('button', { name: '查看项目：临时项目' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '临时项目' })).toBeVisible();
    await expect(taskRow(page, '临时任务')).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('1');

    // 取消删除
    await page.getByRole('button', { name: '删除项目：临时项目' }).click();
    const confirm = page.getByRole('dialog', { name: '删除项目' });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('临时项目');
    await expect(confirm).toContainText('1 个任务');
    await confirm.getByRole('button', { name: '取消' }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole('button', { name: '查看项目：临时项目' })).toBeVisible();
    await expect(taskRow(page, '临时任务')).toBeVisible();

    // 确认删除：项目及其任务一起删除，并回到所有任务
    await page.getByRole('button', { name: '删除项目：临时项目' }).click();
    await confirm.getByRole('button', { name: '删除项目', exact: true }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole('button', { name: '查看项目：临时项目' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(taskRow(page, '临时任务')).toHaveCount(0);
    await expect(page.locator('#navAllCount')).toHaveText('0');

    // 刷新后不会复活
    await reloadApp(page);
    await expect(page.getByRole('button', { name: '查看项目：临时项目' })).toHaveCount(0);
    await expect(page.locator('#emptyState')).toBeVisible();

    // API 核对：项目与任务都已删除
    const projectsRes = await page.request.get('/api/projects');
    const { projects } = await projectsRes.json();
    expect(projects.map((p) => p.name)).toEqual(['工作', '个人', '学习']);
    const tasksRes = await page.request.get('/api/tasks');
    expect((await tasksRes.json()).tasks).toHaveLength(0);
  });

  test('项目视图下统计独立，清除已完成只影响当前项目', { tag: '@regression' }, async ({ page, request }) => {
    const workId = await getProjectId(request, '工作');
    const personalId = await getProjectId(request, '个人');

    await createTask(request, { title: '工作已完成1', projectId: workId, completed: true });
    await createTask(request, { title: '工作已完成2', projectId: workId, completed: true });
    await createTask(request, { title: '工作进行中', projectId: workId });
    await createTask(request, { title: '个人已完成', projectId: personalId, completed: true });
    await createTask(request, { title: '个人进行中', projectId: personalId });
    await reloadApp(page);

    await expect(page.locator('#navAllCount')).toHaveText('5');
    await expect(page.locator('#statTotal')).toHaveText('5');

    // 切到“工作”项目：统计只包含工作项目
    await page.getByRole('button', { name: '查看项目：工作' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '工作' })).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('3');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(page.locator('#statCompleted')).toHaveText('2');
    await expect(page.locator('#statTotalSub')).toHaveText('项目「工作」');
    await expect(page.locator('#progressText')).toHaveText('67%');
    await expect(page.locator('#resultCount')).toHaveText('共 3 个任务');
    await expect(page.locator('#clearCompletedBtn')).toContainText('(2)');
    await expect(taskRow(page, '个人已完成')).toHaveCount(0);

    // 清除已完成仅作用于“工作”项目
    await page.getByRole('button', { name: /^清除已完成/ }).click();
    const confirm = page.getByRole('dialog', { name: '清除已完成任务' });
    await expect(confirm).toContainText('项目「工作」中');
    await expect(confirm).toContainText('2 个已完成任务');
    await confirm.getByRole('button', { name: '确认清除' }).click();
    await expect(confirm).toBeHidden();

    await expect(page.locator('#statTotal')).toHaveText('1');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(page.locator('#statCompleted')).toHaveText('0');
    // 清除后只剩 1 个未完成任务：完成数 0 / 总数 1
    await expect(page.locator('#progressText')).toHaveText('0%');
    await expect(page.locator('#progressHint')).toHaveText('还有 1 个任务待完成');
    await expect(taskRow(page, '工作进行中')).toBeVisible();
    await expect(taskRow(page, '工作已完成1')).toHaveCount(0);
    await expect(taskRow(page, '工作已完成2')).toHaveCount(0);
    await expect(projectItem(page, '工作').locator('.project-count')).toHaveText('1');
    await expect(page.locator('#navAllCount')).toHaveText('3');

    // 切到“个人”项目：个人已完成的任务不受影响
    await page.getByRole('button', { name: '查看项目：个人' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '个人' })).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('2');
    await expect(page.locator('#statActive')).toHaveText('1');
    await expect(page.locator('#statCompleted')).toHaveText('1');
    await expect(page.locator('#progressText')).toHaveText('50%');
    await expect(taskRow(page, '个人已完成')).toBeVisible();
    await expect(taskRow(page, '个人进行中')).toBeVisible();
    await expect(taskRow(page, '工作进行中')).toHaveCount(0);

    // 回到所有任务：全局统计
    await page.getByRole('button', { name: /^所有任务/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('3');
    await expect(page.locator('#statActive')).toHaveText('2');
    await expect(page.locator('#statCompleted')).toHaveText('1');
    await expect(page.locator('#statTotalSub')).toHaveText('全部项目');
    await expect(page.locator('#progressText')).toHaveText('33%');
    await expect(taskRow(page, '工作进行中')).toBeVisible();
    await expect(taskRow(page, '个人进行中')).toBeVisible();
    await expect(taskRow(page, '个人已完成')).toBeVisible();
    await expect(taskRow(page, '工作已完成1')).toHaveCount(0);
    await expect(taskRow(page, '工作已完成2')).toHaveCount(0);

    // 刷新后持久化
    await reloadApp(page);
    await expect(page.locator('#statTotal')).toHaveText('3');
    await expect(page.locator('#statActive')).toHaveText('2');
    await expect(page.locator('#statCompleted')).toHaveText('1');
    await expect(taskRow(page, '个人已完成')).toBeVisible();
  });
});
