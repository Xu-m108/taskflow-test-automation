// E2E 测试模板（Playwright + 真实服务 + tests/support/helpers.js）
// 使用方式：复制到 tests/<需求标题>/e2e/<module>.spec.js，按用例 JSON 补全测试
import { test, expect } from '@playwright/test';
import { resetData, openApp, reloadApp } from '../../support/helpers.js';

test.describe('需求标题 — 模块名', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  // 关键主路径用 @smoke + @regression；非主路径只打 @regression。
  test('[TC-E2E-001] 示例：新建任务后列表与统计更新，刷新后保留', { tag: ['@smoke', '@regression'] }, async ({ page }) => {
    await page.getByRole('button', { name: '新建任务', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '新建任务' });
    await dialog.getByLabel('任务标题').fill('示例任务');
    await dialog.getByRole('button', { name: '创建任务' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('示例任务', { exact: true })).toBeVisible();
    await expect(page.locator('#statTotal')).toHaveText('1');

    await reloadApp(page);
    await expect(page.getByText('示例任务', { exact: true })).toBeVisible();
  });
});
