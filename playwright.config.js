import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT) || 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
// 有头演示时可通过 E2E_SLOW_MO 放慢每个操作，便于肉眼观察，例如：
//   E2E_SLOW_MO=250 npx playwright test --headed --workers=1
const slowMo = Math.max(0, Number(process.env.E2E_SLOW_MO) || 0);
// 录屏默认关闭；需要留档 / 演示时可设置：
//   E2E_VIDEO=on E2E_SLOW_MO=250 npx playwright test --headed --workers=1
// 可选值：on / off / retain-on-failure / on-first-retry / on-all-retries
const video = process.env.E2E_VIDEO || 'off';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 6_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: BASE_URL,
    // 使用本机已安装的 Google Chrome，无需额外下载浏览器
    channel: 'chrome',
    locale: 'zh-CN',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video,
    launchOptions: { slowMo },
  },
  webServer: {
    command: 'node --disable-warning=ExperimentalWarning server/index.js',
    url: `${BASE_URL}/api/health`,
    env: {
      PORT: String(PORT),
      DB_PATH: ':memory:',
      NODE_ENV: 'test',
    },
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
