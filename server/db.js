import { DatabaseSync } from 'node:sqlite';

export const DEFAULT_PROJECTS = [
  { name: '工作', color: '#4f6ef7' },
  { name: '个人', color: '#10b981' },
  { name: '学习', color: '#f59e0b' },
];

export const SCHEMA_VERSION = 2;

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
    due_time TEXT,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    completed_at TEXT,
    recurrence_json TEXT,
    series_id TEXT,
    generated_from_id INTEGER,
    reminder_offset INTEGER,
    pristine INTEGER NOT NULL DEFAULT 0 CHECK (pristine IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subtasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    scheduled_for TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'base' CHECK (kind IN ('base', 'snooze')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'fired', 'read', 'cancelled')),
    missed INTEGER NOT NULL DEFAULT 0 CHECK (missed IN (0, 1)),
    created_at TEXT NOT NULL,
    fired_at TEXT,
    read_at TEXT
  );

  CREATE TABLE IF NOT EXISTS saved_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    definition TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    project_id INTEGER NOT NULL,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    subtasks_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_used_at TEXT
  );

  CREATE TABLE IF NOT EXISTS undo_operations (
    token TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed);
  CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
  CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks(task_id);
  CREATE INDEX IF NOT EXISTS idx_reminders_status ON reminders(status, scheduled_for);
  CREATE INDEX IF NOT EXISTS idx_reminders_task ON reminders(task_id);
`;

const TASK_COLUMN_MIGRATIONS = [
  ['due_time', 'TEXT'],
  ['recurrence_json', 'TEXT'],
  ['series_id', 'TEXT'],
  ['generated_from_id', 'INTEGER'],
  ['reminder_offset', 'INTEGER'],
  ['pristine', 'INTEGER NOT NULL DEFAULT 0'],
];

function migrate(db) {
  const columns = new Set(
    db.prepare('PRAGMA table_info(tasks)').all().map((column) => column.name)
  );
  for (const [name, definition] of TASK_COLUMN_MIGRATIONS) {
    if (!columns.has(name)) {
      db.exec(`ALTER TABLE tasks ADD COLUMN ${name} ${definition};`);
    }
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_generated_from ON tasks(generated_from_id);');
  db.exec('PRAGMA user_version = ' + SCHEMA_VERSION + ';');
}

/**
 * 打开数据库、建表、执行兼容迁移，并在首次运行时写入默认项目。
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
  migrate(db);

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
