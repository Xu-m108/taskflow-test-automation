import { expect } from '@playwright/test';

export const DEFAULT_PROJECTS = [
  { id: 1, name: '工作', color: '#4f6ef7' },
  { id: 2, name: '个人', color: '#10b981' },
  { id: 3, name: '学习', color: '#f59e0b' },
];

/** 返回相对今天偏移 offset 天的本地日期字符串 YYYY-MM-DD */
export function dateOffset(offset = 0) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 每个测试前通过 API 把数据重置为干净状态：
 * 删除所有任务、删除自定义项目，并把三个默认项目恢复原样。
 */
export async function resetData(request) {
  const tasksRes = await request.get('/api/tasks');
  expect(tasksRes.ok()).toBeTruthy();
  const { tasks } = await tasksRes.json();
  for (const task of tasks) {
    const res = await request.delete(`/api/tasks/${task.id}`);
    expect([204, 404]).toContain(res.status());
  }

  const viewsRes = await request.get('/api/views');
  if (viewsRes.ok()) {
    const { views } = await viewsRes.json();
    for (const view of views) {
      const res = await request.delete(`/api/views/${view.id}`);
      expect([200, 404]).toContain(res.status());
    }
  }

  const templatesRes = await request.get('/api/templates');
  if (templatesRes.ok()) {
    const { templates } = await templatesRes.json();
    for (const template of templates) {
      const res = await request.delete(`/api/templates/${template.id}`);
      expect([200, 404]).toContain(res.status());
    }
  }

  const projectsRes = await request.get('/api/projects');
  expect(projectsRes.ok()).toBeTruthy();
  const { projects } = await projectsRes.json();
  for (const project of projects) {
    if (project.id > 3) {
      const res = await request.delete(`/api/projects/${project.id}?force=true`);
      expect([200, 404]).toContain(res.status());
    }
  }

  for (const project of DEFAULT_PROJECTS) {
    const res = await request.patch(`/api/projects/${project.id}`, {
      data: { name: project.name, color: project.color },
    });
    expect(res.ok()).toBeTruthy();
  }
}

export async function getProjectId(request, name) {
  const res = await request.get('/api/projects');
  const { projects } = await res.json();
  const project = projects.find((p) => p.name === name);
  if (!project) throw new Error(`未找到项目：${name}`);
  return project.id;
}

export async function createTask(request, overrides = {}) {
  const projectId = overrides.projectId ?? (await getProjectId(request, '工作'));
  const { completed = false, ...rest } = overrides;
  const payload = {
    title: '测试任务',
    notes: '',
    priority: 'medium',
    dueDate: null,
    ...rest,
    projectId,
  };
  const res = await request.post('/api/tasks', { data: payload });
  if (!res.ok()) {
    throw new Error(`创建任务失败 (${res.status()}): ${await res.text()}`);
  }
  const { task } = await res.json();
  if (completed) {
    const patchRes = await request.patch(`/api/tasks/${task.id}`, {
      data: { completed: true },
    });
    if (!patchRes.ok()) throw new Error(`设置完成状态失败: ${await patchRes.text()}`);
    return (await patchRes.json()).task;
  }
  return task;
}

export async function openApp(page) {
  await page.goto('/');
  await expect(page.locator('#loadingState')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

export async function reloadApp(page) {
  await page.reload();
  await expect(page.locator('#loadingState')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** 按标题精确定位任务行 */
export function taskRow(page, title) {
  const exact = new RegExp(`^${escapeRegExp(title)}$`);
  return page.locator('.task-item').filter({
    has: page.locator('.task-title', { hasText: exact }),
  });
}

/** 按名称精确定位侧边栏项目条目 */
export function projectItem(page, name) {
  const exact = new RegExp(`^${escapeRegExp(name)}$`);
  return page.locator('.project-item').filter({
    has: page.locator('.project-name', { hasText: exact }),
  });
}

export async function expectTaskTitles(page, titles) {
  await expect(page.locator('.task-title')).toHaveText(titles);
}
