# 测试代码模式（TaskFlow 参考 & 其他系统迁移要点）

## 1. 目录与命名约定

```text
tests/<需求标题>/
├── api/cases.json + <module>.test.js      # API 用例 JSON + node:test 可执行测试
├── e2e/cases.json + <module>.spec.js      # E2E 用例 JSON + Playwright 可执行测试
├── meta.json
└── README.md
```

- 测试名带用例编号前缀，并打冒烟 / 回归标签：
  - E2E：`test('[TC-E2E-001] 新建每天重复任务', { tag: ['@smoke', '@regression'] }, ...)`；非主路径用 `{ tag: '@regression' }`；
  - API：`test('[regression][TC-API-001] 重复规则创建校验', ...)`；冒烟子集用 `test('[smoke][regression][TC-API-001] ...', ...)`；
- 一个测试文件按模块/功能组织；一个用例可由一条测试覆盖，也可由多条测试拆分覆盖（在 README 记录映射）；
- 不要修改 `cases.json` 的必填字段语义；可增加 `automation` 等扩展字段，或把映射放 README。

## 2. API 测试模式（TaskFlow：node:test + 内存 SQLite + 随机端口）

参考 `tests/TaskFlow 新功能需求文档/api/features.test.js`。

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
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

  async function api(pathname, { method = 'GET', body } = {}) {
    const res = await fetch(`${base}/api${pathname}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: res.status, data };
  }

  return { api, db };
}

test('[regression][TC-API-001] 重复规则创建校验', async (t) => {
  const { api } = await setup(t);
  const bad = await api('/tasks', { method: 'POST', body: { title: '每周空选', projectId: 1, recurrence: { type: 'weekly', weekdays: [] } } });
  assert.equal(bad.status, 400);
  assert.ok(bad.data.error.fields.recurrence);
});
```

要点：

- 每个测试独立 `:memory:` 数据库 + 随机端口；`t.after` 关闭 server/db，用例互不影响；
- 不依赖共享可变全局状态/执行顺序；可并行 `node --test`；
- 覆盖成功、字段校验失败（`error.fields`）、边界、冲突/不存在、事务回滚、幂等；
- 接口路径未定：按“建议接口 + 以研发设计为准”写，断言集中在业务契约/状态码/响应字段/数据状态，接口确定后集中替换；
- 其他后端：把 `setup` 换成测试数据库/schema、迁移、事务清理或测试专用 reset；不要访问生产库。

## 3. E2E 测试模式（Playwright + 真实服务 + 共享 helpers）

参考 `tests/TaskFlow 新功能需求文档/e2e/planning.spec.js` 与 `tests/support/helpers.js`。

```js
import { test, expect } from '@playwright/test';
import { resetData, openApp, reloadApp } from '../../support/helpers.js';

test.describe('计划视图', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  test('[TC-E2E-001] 智能日期视图：空状态、计数与范围', { tag: ['@smoke', '@regression'] }, async ({ page }) => {
    await page.locator('#navTodayBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: '今天' })).toBeVisible();
    await expect(page.locator('#emptyTitle')).toHaveText('今天没有待办');
  });
});
```

要点：

- `tests/support/helpers.js` 放共享 helper：`resetData`（通过真实 API 清理任务/视图/模板/自定义项目并恢复默认项目）、`openApp`/`reloadApp`、`taskRow`/`projectItem`、`dateOffset` 等；
- 每个用例 `beforeEach` 重置数据 + 打开应用；用例之间不依赖执行顺序；
- Arrange 用 API 造数（`request.post('/api/tasks', ...)` 或 helper）；Act 用真实 UI；Assert 用 UI 状态 + 关键路径 API 核对/刷新持久化；
- 定位优先用户语义（role/label）或公司项目的 testid 契约；禁止 XPath、长 CSS 链、`nth-child` 定位业务对象；
- 无固定 `waitForTimeout`；使用自动等待与 Web-first 断言；涉及日期用相对日期或可控时钟；Toast/动画需等待稳定状态；
- 弹窗/空状态/接口失败可用 `page.route` 模拟；不要依赖真实外部网络/第三方。
- 多需求共享：`testDir: './tests'` + `testMatch: '**/*.spec.js'`；spec 在 `tests/<需求>/e2e/` 下 import `../../support/helpers.js`。

## 4. 用例 JSON ↔ 测试代码映射

- 推荐测试名带 `[TC-API-xxx]` / `[TC-E2E-xxx]`；在 `tests/<需求标题>/README.md` 列出映射表：用例编号 → 测试文件 → 测试名 → 覆盖要点/未覆盖说明；
- 新增/修改用例时同步修改测试与映射；禁止 case JSON 有测试不覆盖、或测试无对应用例的“黑户”；
- 允许一个用例对应多条测试（例如同规则多组输入）和一个测试覆盖多个紧密相关用例，但必须在 README 说明；
- 未自动化/手工项：在 README 列明原因与手工验证方式。

## 5. 迁移到其他系统的注意点

| TaskFlow 模式 | 其他系统替换为 |
| --- | --- |
| `:memory:` SQLite + `openDatabase` | 测试数据库/schema + 迁移/种子；每 worker 独立隔离 |
| `resetData` 调 `/api/tasks` 等清理 | 测试专用 reset API（仅测试环境）、fixture 快照、SQL 清理、事务回滚 |
| 端口 4173 + 单 webServer | 多 `webServer` / Docker Compose / 已有测试环境 baseURL |
| 无登录 | API 登录 + `storageState`；多角色/多租户用多份 state / 每 worker 独立租户 |
| 真实日期 + 相对日期 | 定时/提醒类用 Playwright Clock 或可控时钟，避免真实等待 |
| Chrome only | 按需增加 Firefox/WebKit projects；按浏览器矩阵分层 |
| 语义定位优先 | 公司项目/国际化/组件库：`data-testid` 契约 + Page Object + 关键路径语义断言 + axe 检查 |
| 纯 Web | 原生 App/小程序换用 Maestro/Detox/Appium 等；方法论保留但测试代码不适用 Playwright |
| 无外部依赖 | 支付/短信/邮件/OAuth 用沙箱或测试替身，E2E 不打真实第三方 |
