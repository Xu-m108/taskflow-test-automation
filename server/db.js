import { DatabaseSync } from 'node:sqlite';

export const DEFAULT_PROJECTS = [
  { name: '工作', color: '#4f6ef7' },
  { name: '个人', color: '#10b981' },
  { name: '学习', color: '#f59e0b' },
];

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    color TEXT NOT NULL DEFAULT '#4f6ef7',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    due_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    completed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed);
  CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
`;

/**
 * 打开数据库、建表，并在首次运行时写入默认项目。
 * @param {string} filename 数据库文件路径，或 ':memory:'
 * @returns {DatabaseSync}
 */
export function openDatabase(filename = ':memory:') {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON;');
  if (filename !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(SCHEMA);

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM projects').get();
  if (Number(count) === 0) {
    const insert = db.prepare('INSERT INTO projects (name, color, created_at) VALUES (?, ?, ?)');
    const now = new Date().toISOString();
    for (const project of DEFAULT_PROJECTS) {
      insert.run(project.name, project.color, now);
    }
  }

  return db;
}
