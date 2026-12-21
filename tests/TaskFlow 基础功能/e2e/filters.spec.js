import { test, expect } from '@playwright/test';
import {
  resetData,
  openApp,
  reloadApp,
  createTask,
  getProjectId,
  taskRow,
  expectTaskTitles,
  dateOffset,
} from '../../support/helpers.js';

test.describe('筛选、搜索与排序', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);

    const workId = await getProjectId(request, '工作');
    const personalId = await getProjectId(request, '个人');

    // 按此顺序创建，便于验证“优先级最高”排序中同优先级按最新创建在前
    await createTask(request, {
      title: '写季度总结',
      notes: '包含预算关键词',
      projectId: workId,
      priority: 'medium',
      dueDate: dateOffset(0),
    });
    await createTask(request, {
      title: '预约牙医',
      projectId: workId,
      priority: 'high',
      dueDate: dateOffset(1),
    });
    await createTask(request, {
      title: '整理书架',
      projectId: personalId,
      priority: 'high',
      dueDate: null,
    });
    await createTask(request, {
      title: '已归档的任务',
      projectId: personalId,
      priority: 'medium',
      dueDate: dateOffset(-1),
      completed: true,
    });

    await openApp(page);
  });

  test('按优先级筛选只影响列表，不改变统计口径', { tag: '@regression' }, async ({ page }) => {
    await expect(page.locator('#resultCount')).toHaveText('共 4 个任务');
    await expect(page.locator('#statTotal')).toHaveText('4');

    await page.getByLabel('按优先级筛选').selectOption('high');

    await expect(taskRow(page, '预约牙医')).toBeVisible();
    await expect(taskRow(page, '整理书架')).toBeVisible();
    await expect(taskRow(page, '写季度总结')).toHaveCount(0);
    await expect(taskRow(page, '已归档的任务')).toHaveCount(0);
    await expect(page.locator('#resultCount')).toHaveText('共 2 个任务');

    // 统计仍反映当前项目/全部任务，而不是筛选结果
    await expect(page.locator('#statTotal')).toHaveText('4');
    await expect(page.locator('#statActive')).toHaveText('3');
    await expect(page.locator('#statCompleted')).toHaveText('1');

    // 与状态筛选叠加：进行中 + 高优先级
    await page.getByRole('tab', { name: '进行中' }).click();
    await expect(page.locator('#resultCount')).toHaveText('共 2 个任务');
    await expect(taskRow(page, '预约牙医')).toBeVisible();
    await expect(taskRow(page, '整理书架')).toBeVisible();

    // 叠加一个无结果的搜索，展示空状态并提供清除筛选
    await page.getByRole('searchbox', { name: '搜索任务' }).fill('牙医');
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');
    await expect(taskRow(page, '预约牙医')).toBeVisible();
    await expect(taskRow(page, '整理书架')).toHaveCount(0);

    await page.getByRole('searchbox', { name: '搜索任务' }).fill('完全不存在');
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('没有找到匹配的任务');
    await expect(page.locator('#emptyAction')).toHaveText('清除筛选');

    // 清除筛选后恢复全部任务
    await page.locator('#emptyAction').click();
    await expect(page.getByRole('searchbox', { name: '搜索任务' })).toHaveValue('');
    await expect(page.getByLabel('按优先级筛选')).toHaveValue('all');
    await expect(page.getByRole('tab', { name: '全部' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#resultCount')).toHaveText('共 4 个任务');
    for (const title of ['写季度总结', '预约牙医', '整理书架', '已归档的任务']) {
      await expect(taskRow(page, title)).toBeVisible();
    }
  });

  test('搜索匹配标题与备注，清空后恢复列表', { tag: ['@smoke', '@regression'] }, async ({ page }) => {
    const search = page.getByRole('searchbox', { name: '搜索任务' });

    // 匹配备注
    await search.fill('预算');
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');
    await expect(taskRow(page, '写季度总结')).toBeVisible();
    await expect(taskRow(page, '预约牙医')).toHaveCount(0);

    // 匹配标题
    await search.fill('书架');
    await expect(page.locator('#resultCount')).toHaveText('共 1 个任务');
    await expect(taskRow(page, '整理书架')).toBeVisible();
    await expect(taskRow(page, '写季度总结')).toHaveCount(0);

    // 无结果
    await search.fill('不存在的关键词');
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('没有找到匹配的任务');
    await expect(taskRow(page, '写季度总结')).toHaveCount(0);
    await expect(page.locator('#resultCount')).toHaveText('共 0 个任务');

    // 清空搜索框
    await search.fill('');
    await expect(page.locator('#emptyState')).toBeHidden();
    await expect(page.locator('#resultCount')).toHaveText('共 4 个任务');
    for (const title of ['写季度总结', '预约牙医', '整理书架', '已归档的任务']) {
      await expect(taskRow(page, title)).toBeVisible();
    }
  });

  test('排序：按截止日期最近与按优先级最高', { tag: '@regression' }, async ({ page }) => {
    // 默认排序：未完成在前，同组内按最新创建在前；已完成沉底
    await expectTaskTitles(page, ['整理书架', '预约牙医', '写季度总结', '已归档的任务']);

    // 截止日期最近：未完成在前；无截止日期排最后；已完成沉底
    await page.getByLabel('排序方式').selectOption('due_asc');
    await expectTaskTitles(page, ['写季度总结', '预约牙医', '整理书架', '已归档的任务']);

    // 优先级最高：未完成在前；高优先级中较新的“整理书架”在前；已完成沉底
    await page.getByLabel('排序方式').selectOption('priority_desc');
    await expectTaskTitles(page, ['整理书架', '预约牙医', '写季度总结', '已归档的任务']);

    // 切换筛选后排序保持
    await page.getByRole('tab', { name: '进行中' }).click();
    await expectTaskTitles(page, ['整理书架', '预约牙医', '写季度总结']);

    // 刷新后回到默认排序（排序状态仅保存在内存中）
    await reloadApp(page);
    await expect(page.getByLabel('排序方式')).toHaveValue('created_desc');
    await expectTaskTitles(page, ['整理书架', '预约牙医', '写季度总结', '已归档的任务']);
  });
});
