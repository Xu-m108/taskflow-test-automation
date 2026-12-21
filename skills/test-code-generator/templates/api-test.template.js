// API 测试模板（TaskFlow：node:test + 内存 SQLite + 随机端口）
// 使用方式：复制到 tests/<需求标题>/api/<module>.test.js，按用例 JSON 补全测试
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
    const init = { method, headers: {} };
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    const res = await fetch(`${base}/api${pathname}`, init);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }

  return { api, db };
}

// 冒烟子集用 [smoke][regression] 前缀；其余用例用 [regression] 前缀。
test('[regression][TC-API-001] 示例：必填字段为空或超长时返回字段错误且不落库', async (t) => {
  const { api } = await setup(t);

  const res = await api('/tasks', {
    method: 'POST',
    body: { title: '   ', projectId: 1 },
  });
  assert.equal(res.status, 400);
  assert.equal(res.data.error.code, 'VALIDATION_ERROR');
  assert.ok(res.data.error.fields.title);
});
