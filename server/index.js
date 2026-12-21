import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDatabase } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';
const dbPath = process.env.DB_PATH || path.join(rootDir, 'data', 'todo.db');

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
}

const db = openDatabase(dbPath);
const app = createApp({ db, publicDir: path.join(rootDir, 'public') });

const server = app.listen(port, host, () => {
  console.log(`TaskFlow 已启动: http://${host}:${port}`);
});

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // 忽略关闭时的错误
    }
    process.exit(0);
  });
  // 兜底：避免长连接阻止退出
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
