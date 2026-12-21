import { test, expect } from '@playwright/test';
import { resetData, openApp, taskRow } from '../../support/helpers.js';

test.describe('界面健壮性与响应式布局', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  test('加载失败时展示错误提示，点击重试后恢复', { tag: '@regression' }, async ({ page }) => {
    let failTasks = true;

    await page.route(/\/api\/tasks\?/, async (route) => {
      if (failTasks) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'INTERNAL_ERROR', message: '服务器暂时不可用，请稍后重试' },
          }),
        });
      } else {
        await route.continue();
      }
    });

    // 重新加载页面，模拟任务接口返回 500
    await page.reload();
    const banner = page.locator('#errorBanner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('服务器暂时不可用，请稍后重试');
    await expect(banner).toHaveAttribute('role', 'alert');
    await expect(page.locator('#loadingState')).toBeHidden();
    await expect(page.locator('#emptyState')).toBeHidden();
    await expect(page.locator('#taskList')).toBeHidden();
    await expect(page.locator('#resultCount')).toHaveText('加载失败');

    // 恢复接口后点击“重试”
    failTasks = false;
    await banner.getByRole('button', { name: '重试' }).click();
    await expect(banner).toBeHidden();
    await expect(page.locator('#loadingState')).toBeHidden();
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('还没有任务');
    await expect(page.getByRole('button', { name: '查看项目：工作' })).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
  });

  test('创建任务接口失败时保留对话框并展示服务端错误', { tag: '@regression' }, async ({ page }) => {
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'VALIDATION_ERROR',
              message: '任务标题不能超过 100 个字符',
              fields: { title: '任务标题不能超过 100 个字符' },
            },
          }),
        });
      } else {
        await route.continue();
      }
    });

    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('这是一个用于模拟服务端校验失败的任务标题');
    await dialog.getByRole('button', { name: '创建任务' }).click();

    await expect(dialog.getByRole('alert')).toHaveText('任务标题不能超过 100 个字符');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('任务标题')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#statTotal')).toHaveText('0');
    await expect(page.locator('#taskList')).toBeHidden();

    // 取消后界面仍然可用
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#emptyState')).toBeVisible();
  });
});

test.describe('移动端布局', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  test('侧边栏以抽屉形式打开，可切换项目并自动收起', { tag: '@regression' }, async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.locator('#menuBtn')).toBeVisible();
    await expect(page.locator('#sidebar')).not.toBeInViewport();

    // 打开抽屉
    await page.locator('#menuBtn').click();
    await expect(page.locator('#sidebar')).toHaveClass(/open/);
    await expect(page.locator('#sidebar')).toBeInViewport();
    await expect(page.locator('#sidebarBackdrop')).toHaveClass(/open/);

    // 选择项目后抽屉自动收起
    await page.getByRole('button', { name: '查看项目：个人' }).click();
    await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
    await expect(page.locator('#sidebar')).not.toBeInViewport();
    await expect(page.getByRole('heading', { level: 1, name: '个人' })).toBeVisible();
    await expect(page.locator('#statTotalSub')).toHaveText('项目「个人」');

    // 移动端仍然可以打开新建任务对话框，且默认选中当前项目
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('所属项目').locator('option:checked')).toHaveText('个人');
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toBeHidden();

    // 点击遮罩关闭抽屉
    await page.locator('#menuBtn').click();
    await expect(page.locator('#sidebar')).toHaveClass(/open/);
    await page.mouse.click(370, 420);
    await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
    await expect(page.locator('#sidebarBackdrop')).not.toHaveClass(/open/);
    await expect(page.getByRole('heading', { level: 1, name: '个人' })).toBeVisible();

    // 再次打开并切回所有任务
    await page.locator('#menuBtn').click();
    await page.getByRole('button', { name: /^所有任务/ }).click();
    await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
    await expect(page.getByRole('heading', { level: 1, name: '所有任务' })).toBeVisible();
    await expect(page.locator('#emptyState')).toBeVisible();
    await expect(taskRow(page, '任何任务')).toHaveCount(0);
  });
});
