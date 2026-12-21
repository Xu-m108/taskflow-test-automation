(function () {
  'use strict';

  const PROJECT_COLORS = [
    { name: '靛蓝', value: '#4f6ef7' },
    { name: '翠绿', value: '#10b981' },
    { name: '琥珀', value: '#f59e0b' },
    { name: '玫红', value: '#ec4899' },
    { name: '紫罗兰', value: '#8b5cf6' },
    { name: '天空蓝', value: '#0ea5e9' },
    { name: '珊瑚红', value: '#ef4444' },
    { name: '石墨灰', value: '#64748b' },
  ];

  const PRIORITY_LABELS = {
    high: '高优先级',
    medium: '中优先级',
    low: '低优先级',
  };

  const ICONS = {
    check:
      '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    calendar:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="3" stroke="currentColor" stroke-width="2"/><path d="M8 3.5v4M16 3.5v4M4 10h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    edit:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20h4.2L19.5 8.7a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 15.8V20z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M13.8 6l3.2 3.2" stroke="currentColor" stroke-width="1.9"/></svg>',
    trash:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M7 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h5.2A1.5 1.5 0 0 0 16.1 19L17 7M10.2 11v5.5M13.8 11v5.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    toastCheck:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M8 12.3l2.7 2.7 5-5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    toastAlert:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 7.5v5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.3" r="1.1" fill="currentColor"/></svg>',
  };

  const $ = (selector) => document.querySelector(selector);

  const els = {
    sidebar: $('#sidebar'),
    sidebarClose: $('#sidebarClose'),
    sidebarBackdrop: $('#sidebarBackdrop'),
    menuBtn: $('#menuBtn'),
    allTasksBtn: $('#allTasksBtn'),
    navAllCount: $('#navAllCount'),
    addProjectBtn: $('#addProjectBtn'),
    projectList: $('#projectList'),
    progressLabel: $('#progressLabel'),
    progressText: $('#progressText'),
    progressFill: $('#progressFill'),
    progressHint: $('#progressHint'),
    progressBar: $('#progressBar'),

    searchInput: $('#searchInput'),
    newTaskBtn: $('#newTaskBtn'),
    pageEyebrow: $('#pageEyebrow'),
    pageTitle: $('#pageTitle'),
    pageSubtitle: $('#pageSubtitle'),

    statTotal: $('#statTotal'),
    statTotalSub: $('#statTotalSub'),
    statActive: $('#statActive'),
    statActiveSub: $('#statActiveSub'),
    statCompleted: $('#statCompleted'),
    statCompletedSub: $('#statCompletedSub'),
    statOverdue: $('#statOverdue'),
    statOverdueSub: $('#statOverdueSub'),
    overdueCard: $('.stat-card[data-kind="overdue"]'),

    errorBanner: $('#errorBanner'),
    errorBannerText: $('#errorBannerText'),
    retryBtn: $('#retryBtn'),

    tabButtons: Array.from(document.querySelectorAll('.tabs [role="tab"]')),
    priorityFilter: $('#priorityFilter'),
    sortSelect: $('#sortSelect'),
    resultCount: $('#resultCount'),
    clearCompletedBtn: $('#clearCompletedBtn'),
    loadingState: $('#loadingState'),
    taskList: $('#taskList'),
    emptyState: $('#emptyState'),
    emptyTitle: $('#emptyTitle'),
    emptyText: $('#emptyText'),
    emptyAction: $('#emptyAction'),

    taskDialog: $('#taskDialog'),
    taskDialogEyebrow: $('#taskDialogEyebrow'),
    taskDialogTitle: $('#taskDialogTitle'),
    taskDialogClose: $('#taskDialogClose'),
    taskForm: $('#taskForm'),
    taskFormError: $('#taskFormError'),
    taskTitle: $('#taskTitle'),
    titleCounter: $('#titleCounter'),
    taskNotes: $('#taskNotes'),
    taskProject: $('#taskProject'),
    taskPriority: $('#taskPriority'),
    taskDueDate: $('#taskDueDate'),
    taskCancelBtn: $('#taskCancelBtn'),
    taskSubmitBtn: $('#taskSubmitBtn'),

    projectDialog: $('#projectDialog'),
    projectDialogTitle: $('#projectDialogTitle'),
    projectDialogClose: $('#projectDialogClose'),
    projectForm: $('#projectForm'),
    projectFormError: $('#projectFormError'),
    projectName: $('#projectName'),
    projectNameCounter: $('#projectNameCounter'),
    colorSwatches: $('#colorSwatches'),
    projectCancelBtn: $('#projectCancelBtn'),
    projectSubmitBtn: $('#projectSubmitBtn'),

    confirmDialog: $('#confirmDialog'),
    confirmForm: $('#confirmForm'),
    confirmTitle: $('#confirmTitle'),
    confirmMessage: $('#confirmMessage'),
    confirmCancel: $('#confirmCancel'),
    confirmOk: $('#confirmOk'),

    toastContainer: $('#toastContainer'),
  };

  class ApiError extends Error {
    constructor(message, status = 0, code = '', fields = null) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.fields = fields;
    }
  }

  const state = {
    projects: [],
    tasks: [],
    stats: { total: 0, active: 0, completed: 0, overdue: 0, dueToday: 0, completionRate: 0 },
    filters: {
      status: 'all',
      priority: 'all',
      sort: 'created_desc',
      projectId: null,
      q: '',
    },
    loaded: false,
    loadError: null,
    refreshSeq: 0,
    editingTaskId: null,
    editingProjectId: null,
  };

  let searchTimer = null;
  let confirmResolver = null;

  // ==================== 通用工具 ====================

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateString(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayString() {
    return toDateString(new Date());
  }

  function addDaysString(offset) {
    const now = new Date();
    return toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  }

  function parseDateString(value) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatMonthDay(value) {
    const date = parseDateString(value);
    const now = new Date();
    const md = `${date.getMonth() + 1}月${date.getDate()}日`;
    return date.getFullYear() === now.getFullYear() ? md : `${date.getFullYear()}年${md}`;
  }

  function formatTodayLabel() {
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(new Date());
    } catch {
      return formatMonthDay(todayString());
    }
  }

  function safeColor(color) {
    return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#4f46e5';
  }

  function currentProject() {
    if (state.filters.projectId === null) return null;
    return state.projects.find((p) => p.id === state.filters.projectId) || null;
  }

  function getDueInfo(task) {
    if (!task.dueDate) return null;
    const today = todayString();
    const tomorrow = addDaysString(1);

    if (task.completed) {
      return { label: `${formatMonthDay(task.dueDate)} 截止`, cls: '' };
    }
    if (task.dueDate < today) {
      return { label: `已逾期 · ${formatMonthDay(task.dueDate)}`, cls: 'overdue' };
    }
    if (task.dueDate === today) {
      return { label: '今天到期', cls: 'today' };
    }
    if (task.dueDate === tomorrow) {
      return { label: '明天到期', cls: 'soon' };
    }
    return { label: `${formatMonthDay(task.dueDate)} 到期`, cls: '' };
  }

  // ==================== API ====================

  async function api(path, { method = 'GET', body } = {}) {
    const init = { method, headers: {} };
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(`/api${path}`, init);
    } catch {
      throw new ApiError('无法连接服务器，请检查服务是否已启动后重试', 0, 'NETWORK_ERROR');
    }

    if (response.status === 204) return null;

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const err = data && data.error ? data.error : {};
      throw new ApiError(
        err.message || `请求失败（${response.status}）`,
        response.status,
        err.code || '',
        err.fields || null
      );
    }
    return data;
  }

  function buildTaskQuery() {
    const { status, priority, sort, projectId, q } = state.filters;
    const params = new URLSearchParams();
    if (status !== 'all') params.set('status', status);
    if (priority !== 'all') params.set('priority', priority);
    if (projectId !== null) params.set('projectId', String(projectId));
    if (q.trim()) params.set('q', q.trim());
    params.set('sort', sort);
    return params.toString();
  }

  async function refreshData() {
    const seq = ++state.refreshSeq;
    try {
      const projectId = state.filters.projectId;
      const statsParams = new URLSearchParams({ today: todayString() });
      if (projectId !== null) statsParams.set('projectId', String(projectId));
      const [projectsRes, statsRes, tasksRes] = await Promise.all([
        api('/projects'),
        api(`/stats?${statsParams.toString()}`),
        api(`/tasks?${buildTaskQuery()}`),
      ]);
      if (seq !== state.refreshSeq) return false;

      state.projects = projectsRes.projects;
      state.stats = statsRes;
      state.tasks = tasksRes.tasks;
      state.loaded = true;
      state.loadError = null;

      // 当前选中的项目已不存在时回到“所有任务”
      if (state.filters.projectId !== null && !state.projects.some((p) => p.id === state.filters.projectId)) {
        state.filters.projectId = null;
        return refreshData();
      }

      render();
      return true;
    } catch (err) {
      if (seq !== state.refreshSeq) return false;
      state.loaded = true;
      state.loadError = err instanceof ApiError ? err.message : '加载失败，请稍后重试';
      render();
      return false;
    }
  }

  // ==================== Toast ====================

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast${type === 'error' ? ' error' : ''}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML = type === 'error' ? ICONS.toastAlert : ICONS.toastCheck;
    const text = document.createElement('span');
    text.textContent = message;
    toast.append(text);
    els.toastContainer.append(toast);

    window.setTimeout(() => {
      toast.classList.add('leaving');
      window.setTimeout(() => toast.remove(), 240);
    }, 3200);
  }

  // ==================== 确认对话框 ====================

  function askConfirm({ title, message, confirmText = '删除' }) {
    if (confirmResolver) {
      const previous = confirmResolver;
      confirmResolver = null;
      previous(false);
    }
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOk.textContent = confirmText;
    els.confirmDialog.showModal();
    els.confirmCancel.focus();
    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }

  function settleConfirm(value) {
    if (!confirmResolver) return;
    const resolve = confirmResolver;
    confirmResolver = null;
    if (els.confirmDialog.open) els.confirmDialog.close();
    resolve(value);
  }

  // ==================== 渲染：侧边栏 ====================

  function renderSidebar() {
    const project = currentProject();
    const totalTasks = state.projects.reduce((sum, p) => sum + p.taskCount, 0);
    els.navAllCount.textContent = String(totalTasks);

    const allActive = state.filters.projectId === null;
    els.allTasksBtn.classList.toggle('active', allActive);
    if (allActive) els.allTasksBtn.setAttribute('aria-current', 'true');
    else els.allTasksBtn.removeAttribute('aria-current');

    els.projectList.textContent = '';
    const canDelete = state.projects.length > 1;

    for (const p of state.projects) {
      const active = state.filters.projectId === p.id;
      const item = document.createElement('li');
      item.className = `project-item${active ? ' active' : ''}`;
      item.dataset.projectId = String(p.id);

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'project-select';
      selectBtn.setAttribute('aria-label', `查看项目：${p.name}`);
      if (active) selectBtn.setAttribute('aria-current', 'true');

      const dot = document.createElement('span');
      dot.className = 'project-dot';
      dot.style.background = safeColor(p.color);
      const name = document.createElement('span');
      name.className = 'project-name';
      name.textContent = p.name;
      selectBtn.append(dot, name);

      const actions = document.createElement('div');
      actions.className = 'project-actions';

      const count = document.createElement('span');
      count.className = 'project-count';
      count.textContent = String(p.taskCount);
      count.title = `${p.taskCount} 个任务，${p.activeCount} 个进行中`;

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn tiny edit-project';
      editBtn.setAttribute('aria-label', `编辑项目：${p.name}`);
      editBtn.title = '编辑项目';
      editBtn.innerHTML = ICONS.edit;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn tiny danger delete-project';
      delBtn.setAttribute('aria-label', `删除项目：${p.name}`);
      delBtn.title = canDelete ? '删除项目' : '至少需要保留一个项目';
      delBtn.disabled = !canDelete;
      delBtn.innerHTML = ICONS.trash;

      actions.append(count, editBtn, delBtn);
      item.append(selectBtn, actions);
      els.projectList.append(item);
    }

    const stats = state.stats;
    const rate = stats.completionRate || 0;
    els.progressText.textContent = `${rate}%`;
    els.progressFill.style.width = `${rate}%`;
    els.progressBar.setAttribute('aria-valuenow', String(rate));
    els.progressLabel.textContent = project ? `${project.name} · 完成进度` : '全部任务 · 完成进度';
    if (!state.loaded || state.loadError) {
      els.progressHint.textContent = state.loadError ? '数据加载失败，请重试' : '正在加载任务…';
    } else if (stats.total === 0) {
      els.progressHint.textContent = '添加任务，开始规划吧';
    } else if (stats.active === 0) {
      els.progressHint.textContent = '太棒了，任务已全部完成！';
    } else {
      els.progressHint.textContent = `还有 ${stats.active} 个任务待完成`;
    }
  }

  // ==================== 渲染：标题 / 统计 ====================

  function renderHeader() {
    const project = currentProject();
    const stats = state.stats;

    if (!state.loaded && !state.loadError) {
      els.pageSubtitle.textContent = '正在加载任务…';
    } else if (project) {
      els.pageEyebrow.textContent = '项目视图';
      els.pageTitle.textContent = project.name;
      els.pageSubtitle.textContent = `共 ${stats.total} 个任务 · ${stats.active} 个进行中 · ${stats.completed} 个已完成`;
    } else {
      els.pageEyebrow.textContent = '任务总览';
      els.pageTitle.textContent = '所有任务';
      els.pageSubtitle.textContent = `今天是 ${formatTodayLabel()} · 共 ${stats.total} 个任务，${stats.active} 个进行中`;
    }
  }

  function renderStats() {
    const stats = state.stats;
    const project = currentProject();

    els.statTotal.textContent = String(stats.total);
    els.statActive.textContent = String(stats.active);
    els.statCompleted.textContent = String(stats.completed);
    els.statOverdue.textContent = String(stats.overdue);

    els.statTotalSub.textContent = project ? `项目「${project.name}」` : '全部项目';
    els.statActiveSub.textContent = stats.dueToday > 0 ? `${stats.dueToday} 个今日到期` : '暂无今日到期';
    els.statCompletedSub.textContent = `完成率 ${stats.completionRate}%`;
    els.statOverdueSub.textContent = stats.overdue > 0 ? '需要尽快处理' : '没有逾期任务';
    els.overdueCard.classList.toggle('is-alert', stats.overdue > 0);
  }

  function renderFilters() {
    for (const btn of els.tabButtons) {
      const active = btn.dataset.status === state.filters.status;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    if (els.priorityFilter.value !== state.filters.priority) {
      els.priorityFilter.value = state.filters.priority;
    }
    if (els.sortSelect.value !== state.filters.sort) {
      els.sortSelect.value = state.filters.sort;
    }

    const completed = state.stats.completed;
    els.clearCompletedBtn.disabled = completed === 0;
    els.clearCompletedBtn.textContent = completed > 0 ? `清除已完成 (${completed})` : '清除已完成';
  }

  // ==================== 渲染：任务列表 ====================

  function getEmptyContent() {
    const project = currentProject();
    const { status, priority, q } = state.filters;
    const total = state.stats.total;

    if (q.trim()) {
      return {
        title: '没有找到匹配的任务',
        text: '换个关键词试试，或清除筛选条件查看全部任务。',
        action: 'clear-filters',
        actionText: '清除筛选',
      };
    }
    if (status === 'completed') {
      if (total === 0) {
        return {
          title: '还没有任务',
          text: '先创建第一个任务，完成它之后就会出现在这里。',
          action: 'new-task',
          actionText: '新建第一个任务',
        };
      }
      return {
        title: '还没有已完成的任务',
        text: '完成一个任务后，它会出现在这里。',
        action: 'clear-filters',
        actionText: '查看全部任务',
      };
    }
    if (status === 'active') {
      if (total === 0) {
        return {
          title: '还没有任务',
          text: '创建第一个任务，开始高效的一天吧。',
          action: 'new-task',
          actionText: '新建第一个任务',
        };
      }
      return {
        title: '没有进行中的任务',
        text: '所有任务都已完成，休息一下吧。',
        action: 'clear-filters',
        actionText: '查看全部任务',
      };
    }
    if (priority !== 'all') {
      return {
        title: '没有符合条件的任务',
        text: '当前视图下没有该优先级的任务，试试其他筛选条件。',
        action: 'clear-filters',
        actionText: '清除筛选',
      };
    }
    return {
      title: '还没有任务',
      text: project
        ? `项目「${project.name}」里还没有任务，创建第一个吧。`
        : '创建一个任务，开始高效的一天吧。',
      action: 'new-task',
      actionText: '新建第一个任务',
    };
  }

  function createBadge(className, text) {
    const badge = document.createElement('span');
    badge.className = `badge ${className}`;
    badge.textContent = text;
    return badge;
  }

  function renderTask(task) {
    const li = document.createElement('li');
    li.className = `task-item priority-${task.priority}${task.completed ? ' done' : ''}`;
    li.dataset.taskId = String(task.id);

    // 复选框
    const checkLabel = document.createElement('label');
    checkLabel.className = 'task-check';
    checkLabel.title = task.completed ? '标记为未完成' : '标记为已完成';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute(
      'aria-label',
      task.completed ? `标记「${task.title}」为未完成` : `标记「${task.title}」为已完成`
    );

    const checkmark = document.createElement('span');
    checkmark.className = 'checkmark';
    checkmark.innerHTML = ICONS.check;
    checkLabel.append(checkbox, checkmark);

    // 内容
    const body = document.createElement('div');
    body.className = 'task-body';

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;
    body.append(title);

    if (task.notes) {
      const notes = document.createElement('p');
      notes.className = 'task-notes';
      notes.textContent = task.notes;
      body.append(notes);
    }

    const meta = document.createElement('div');
    meta.className = 'task-meta';

    const projectBadge = document.createElement('span');
    projectBadge.className = 'badge project-badge';
    const dot = document.createElement('span');
    dot.className = 'project-dot';
    dot.style.background = safeColor(task.project.color);
    const projectName = document.createElement('span');
    projectName.textContent = task.project.name;
    projectBadge.append(dot, projectName);
    meta.append(projectBadge);

    meta.append(createBadge(`priority-badge ${task.priority}`, PRIORITY_LABELS[task.priority] || task.priority));

    const due = getDueInfo(task);
    if (due) {
      const dueBadge = document.createElement('span');
      dueBadge.className = `badge due-badge${due.cls ? ` ${due.cls}` : ''}`;
      dueBadge.innerHTML = ICONS.calendar;
      dueBadge.append(document.createTextNode(due.label));
      meta.append(dueBadge);
    }

    body.append(meta);

    // 操作按钮
    const actions = document.createElement('div');
    actions.className = 'task-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-btn edit-task';
    editBtn.setAttribute('aria-label', `编辑任务：${task.title}`);
    editBtn.title = '编辑任务';
    editBtn.innerHTML = ICONS.edit;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn danger delete-task';
    delBtn.setAttribute('aria-label', `删除任务：${task.title}`);
    delBtn.title = '删除任务';
    delBtn.innerHTML = ICONS.trash;

    actions.append(editBtn, delBtn);
    li.append(checkLabel, body, actions);
    return li;
  }

  function renderTasks() {
    const showList = state.loaded && state.tasks.length > 0;
    const showEmpty = state.loaded && !state.loadError && state.tasks.length === 0;

    els.loadingState.classList.toggle('hidden', state.loaded);
    els.errorBanner.classList.toggle('hidden', !state.loadError);
    if (state.loadError) els.errorBannerText.textContent = state.loadError;

    els.resultCount.textContent = !state.loaded
      ? '加载中…'
      : state.loadError && state.tasks.length === 0
        ? '加载失败'
        : `共 ${state.tasks.length} 个任务`;

    els.taskList.textContent = '';
    els.taskList.classList.toggle('hidden', !showList);
    if (showList) {
      const fragment = document.createDocumentFragment();
      for (const task of state.tasks) fragment.append(renderTask(task));
      els.taskList.append(fragment);
    }

    els.emptyState.classList.toggle('hidden', !showEmpty);
    if (showEmpty) {
      const content = getEmptyContent();
      els.emptyTitle.textContent = content.title;
      els.emptyText.textContent = content.text;
      const hasAction = content.action && content.action !== 'none';
      els.emptyAction.classList.toggle('hidden', !hasAction);
      els.emptyAction.dataset.action = content.action || 'none';
      els.emptyAction.textContent = content.actionText || '新建第一个任务';
    }
  }

  function render() {
    renderSidebar();
    renderHeader();
    renderStats();
    renderFilters();
    renderTasks();
  }

  // ==================== 任务对话框 ====================

  function populateProjectSelect(selectedId) {
    els.taskProject.textContent = '';
    for (const project of state.projects) {
      const option = document.createElement('option');
      option.value = String(project.id);
      option.textContent = project.name;
      els.taskProject.append(option);
    }
    if (selectedId !== null && selectedId !== undefined && state.projects.some((p) => p.id === selectedId)) {
      els.taskProject.value = String(selectedId);
    }
  }

  function updateTitleCounter() {
    els.titleCounter.textContent = `${els.taskTitle.value.length}/100`;
  }

  function clearTaskError() {
    els.taskFormError.classList.add('hidden');
    els.taskFormError.textContent = '';
    els.taskTitle.removeAttribute('aria-invalid');
  }

  function showTaskError(message, field) {
    clearTaskError();
    els.taskFormError.textContent = message;
    els.taskFormError.classList.remove('hidden');
    if (field === 'title') {
      els.taskTitle.setAttribute('aria-invalid', 'true');
      els.taskTitle.focus();
    } else if (field === 'project') {
      els.taskProject.focus();
    } else if (field === 'dueDate') {
      els.taskDueDate.focus();
    }
  }

  function setTaskSaving(saving) {
    els.taskSubmitBtn.disabled = saving;
    els.taskCancelBtn.disabled = saving;
    els.taskDialogClose.disabled = saving;
    els.taskSubmitBtn.textContent = saving
      ? '保存中…'
      : state.editingTaskId
        ? '保存修改'
        : '创建任务';
  }

  function openTaskDialog(task = null) {
    if (state.projects.length === 0) {
      showToast('请先创建一个项目', 'error');
      return;
    }
    state.editingTaskId = task ? task.id : null;
    els.taskDialogEyebrow.textContent = task ? '更新任务' : '快速记录';
    els.taskDialogTitle.textContent = task ? '编辑任务' : '新建任务';
    clearTaskError();

    els.taskTitle.value = task ? task.title : '';
    els.taskNotes.value = task ? task.notes : '';
    els.taskPriority.value = task ? task.priority : 'medium';
    els.taskDueDate.value = task ? task.dueDate || '' : '';
    const preferredProject = task ? task.projectId : (state.filters.projectId ?? state.projects[0].id);
    populateProjectSelect(preferredProject);
    updateTitleCounter();
    setTaskSaving(false);

    els.taskDialog.showModal();
    els.taskTitle.focus();
  }

  function closeTaskDialog() {
    if (els.taskDialog.open) els.taskDialog.close();
  }

  async function submitTaskForm(event) {
    event.preventDefault();
    if (els.taskSubmitBtn.disabled) return;

    const title = els.taskTitle.value.trim();
    if (!title) {
      showTaskError('请输入任务标题', 'title');
      return;
    }
    if (title.length > 100) {
      showTaskError('任务标题不能超过 100 个字符', 'title');
      return;
    }
    const projectId = Number(els.taskProject.value);
    if (!projectId) {
      showTaskError('请选择所属项目', 'project');
      return;
    }

    const payload = {
      title,
      notes: els.taskNotes.value.trim(),
      projectId,
      priority: els.taskPriority.value,
      dueDate: els.taskDueDate.value || null,
    };
    const editingId = state.editingTaskId;
    clearTaskError();
    setTaskSaving(true);

    try {
      if (editingId) {
        await api(`/tasks/${editingId}`, { method: 'PATCH', body: payload });
        closeTaskDialog();
        showToast('任务已更新');
      } else {
        const data = await api('/tasks', { method: 'POST', body: payload });
        closeTaskDialog();
        // 新任务必须立即可见：清除可能把它隐藏起来的状态/优先级/搜索筛选
        resetListFilters();
        // 如果用户在项目视图里把任务建到了另一个项目，自动切到目标任务所属项目
        if (state.filters.projectId !== null && data.task.projectId !== state.filters.projectId) {
          state.filters.projectId = data.task.projectId;
        }
        showToast('任务已创建');
      }
      await refreshData();
    } catch (err) {
      let field = null;
      if (err instanceof ApiError && err.fields) {
        if (err.fields.title) field = 'title';
        else if (err.fields.projectId) field = 'project';
        else if (err.fields.dueDate) field = 'dueDate';
      }
      showTaskError(err.message || '保存失败，请稍后重试', field);
    } finally {
      setTaskSaving(false);
    }
  }

  async function handleToggleTask(task, checkbox) {
    checkbox.disabled = true;
    try {
      await api(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: { completed: !task.completed },
      });
      await refreshData();
    } catch (err) {
      checkbox.disabled = false;
      checkbox.checked = task.completed;
      showToast(err.message || '更新任务失败', 'error');
      await refreshData();
    }
  }

  async function handleDeleteTask(task) {
    const ok = await askConfirm({
      title: '删除任务',
      message: `确定要删除任务「${task.title}」吗？此操作无法撤销。`,
      confirmText: '删除',
    });
    if (!ok) return;

    try {
      await api(`/tasks/${task.id}`, { method: 'DELETE' });
      showToast('任务已删除');
      await refreshData();
    } catch (err) {
      showToast(err.message || '删除任务失败', 'error');
      await refreshData();
    }
  }

  // ==================== 项目对话框 ====================

  function buildColorSwatches() {
    els.colorSwatches.textContent = '';
    for (const color of PROJECT_COLORS) {
      const label = document.createElement('label');
      label.className = 'swatch';
      label.style.setProperty('--swatch', color.value);
      label.title = color.name;

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'projectColor';
      input.value = color.value;
      input.setAttribute('aria-label', color.name);

      const dot = document.createElement('span');
      dot.className = 'swatch-dot';
      label.append(input, dot);
      els.colorSwatches.append(label);
    }
  }

  function selectProjectColor(color) {
    const inputs = Array.from(els.colorSwatches.querySelectorAll('input[name="projectColor"]'));
    if (inputs.length === 0) return;
    const target =
      inputs.find((input) => input.value.toLowerCase() === String(color || '').toLowerCase()) || inputs[0];
    target.checked = true;
  }

  function updateProjectNameCounter() {
    els.projectNameCounter.textContent = `${els.projectName.value.length}/30`;
  }

  function clearProjectError() {
    els.projectFormError.classList.add('hidden');
    els.projectFormError.textContent = '';
    els.projectName.removeAttribute('aria-invalid');
  }

  function showProjectError(message, field) {
    clearProjectError();
    els.projectFormError.textContent = message;
    els.projectFormError.classList.remove('hidden');
    if (field === 'name') {
      els.projectName.setAttribute('aria-invalid', 'true');
      els.projectName.focus();
    }
  }

  function setProjectSaving(saving) {
    els.projectSubmitBtn.disabled = saving;
    els.projectCancelBtn.disabled = saving;
    els.projectDialogClose.disabled = saving;
    els.projectSubmitBtn.textContent = saving
      ? '保存中…'
      : state.editingProjectId
        ? '保存修改'
        : '创建项目';
  }

  function openProjectDialog(project = null) {
    state.editingProjectId = project ? project.id : null;
    els.projectDialogTitle.textContent = project ? '编辑项目' : '新建项目';
    clearProjectError();
    els.projectName.value = project ? project.name : '';
    selectProjectColor(project ? project.color : PROJECT_COLORS[0].value);
    updateProjectNameCounter();
    setProjectSaving(false);

    els.projectDialog.showModal();
    els.projectName.focus();
  }

  function closeProjectDialog() {
    if (els.projectDialog.open) els.projectDialog.close();
  }

  function resetListFilters() {
    state.filters.status = 'all';
    state.filters.priority = 'all';
    state.filters.q = '';
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
    els.searchInput.value = '';
  }

  async function submitProjectForm(event) {
    event.preventDefault();
    if (els.projectSubmitBtn.disabled) return;

    const name = els.projectName.value.trim();
    if (!name) {
      showProjectError('请输入项目名称', 'name');
      return;
    }
    if (name.length > 30) {
      showProjectError('项目名称不能超过 30 个字符', 'name');
      return;
    }
    const checked = els.colorSwatches.querySelector('input[name="projectColor"]:checked');
    const color = checked ? checked.value : PROJECT_COLORS[0].value;
    const editingId = state.editingProjectId;

    clearProjectError();
    setProjectSaving(true);

    try {
      if (editingId) {
        await api(`/projects/${editingId}`, { method: 'PATCH', body: { name, color } });
        closeProjectDialog();
        showToast('项目已更新');
        await refreshData();
      } else {
        const data = await api('/projects', { method: 'POST', body: { name, color } });
        closeProjectDialog();
        state.filters.projectId = data.project.id;
        resetListFilters();
        showToast('项目已创建');
        await refreshData();
      }
    } catch (err) {
      const field = err instanceof ApiError && err.fields && err.fields.name ? 'name' : null;
      showProjectError(err.message || '保存失败，请稍后重试', field);
    } finally {
      setProjectSaving(false);
    }
  }

  async function handleDeleteProject(project) {
    if (state.projects.length <= 1) {
      showToast('至少需要保留一个项目', 'error');
      return;
    }
    const taskCount = project.taskCount;
    const ok = await askConfirm({
      title: '删除项目',
      message:
        taskCount > 0
          ? `删除项目「${project.name}」会同时永久删除其中的 ${taskCount} 个任务，此操作无法撤销。`
          : `确定要删除项目「${project.name}」吗？此操作无法撤销。`,
      confirmText: '删除项目',
    });
    if (!ok) return;

    try {
      await api(`/projects/${project.id}?force=true`, { method: 'DELETE' });
      if (state.filters.projectId === project.id) {
        state.filters.projectId = null;
      }
      showToast(taskCount > 0 ? `项目及 ${taskCount} 个任务已删除` : '项目已删除');
      await refreshData();
    } catch (err) {
      showToast(err.message || '删除项目失败', 'error');
      await refreshData();
    }
  }

  async function handleClearCompleted() {
    const completed = state.stats.completed;
    if (completed === 0) return;
    const project = currentProject();
    const scope = project ? `项目「${project.name}」中` : '所有项目中';
    const ok = await askConfirm({
      title: '清除已完成任务',
      message: `将永久删除${scope}的 ${completed} 个已完成任务，此操作无法撤销。`,
      confirmText: '确认清除',
    });
    if (!ok) return;

    try {
      const body = project ? { projectId: project.id } : {};
      const data = await api('/tasks/clear-completed', { method: 'POST', body });
      showToast(`已清除 ${data.deleted} 个已完成任务`);
      await refreshData();
    } catch (err) {
      showToast(err.message || '清除失败，请稍后重试', 'error');
      await refreshData();
    }
  }

  // ==================== 侧边栏（移动端） ====================

  function openSidebar() {
    els.sidebar.classList.add('open');
    els.sidebarBackdrop.classList.add('open');
    document.body.classList.add('sidebar-open');
  }

  function closeSidebar() {
    els.sidebar.classList.remove('open');
    els.sidebarBackdrop.classList.remove('open');
    document.body.classList.remove('sidebar-open');
  }

  async function selectProject(projectId) {
    closeSidebar();
    if (state.filters.projectId === projectId) return;
    state.filters.projectId = projectId;
    await refreshData();
  }

  // ==================== 事件绑定 ====================

  function bindEvents() {
    // 侧边栏移动端
    els.menuBtn.addEventListener('click', openSidebar);
    els.sidebarClose.addEventListener('click', closeSidebar);
    els.sidebarBackdrop.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && els.sidebar.classList.contains('open')) closeSidebar();
    });
    const desktopQuery = window.matchMedia('(min-width: 961px)');
    desktopQuery.addEventListener('change', (event) => {
      if (event.matches) closeSidebar();
    });

    // 导航 / 项目
    els.allTasksBtn.addEventListener('click', () => selectProject(null));
    els.addProjectBtn.addEventListener('click', () => openProjectDialog(null));

    els.projectList.addEventListener('click', (event) => {
      const item = event.target.closest('.project-item');
      if (!item) return;
      const id = Number(item.dataset.projectId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) return;

      if (event.target.closest('.project-select')) {
        selectProject(id);
      } else if (event.target.closest('.edit-project')) {
        openProjectDialog(project);
      } else if (event.target.closest('.delete-project')) {
        handleDeleteProject(project);
      }
    });

    // 顶栏
    els.newTaskBtn.addEventListener('click', () => openTaskDialog(null));

    // 筛选 / 搜索 / 排序
    for (const btn of els.tabButtons) {
      btn.addEventListener('click', () => {
        const next = btn.dataset.status;
        if (state.filters.status === next) return;
        state.filters.status = next;
        refreshData();
      });
    }

    els.priorityFilter.addEventListener('change', () => {
      state.filters.priority = els.priorityFilter.value;
      refreshData();
    });

    els.sortSelect.addEventListener('change', () => {
      state.filters.sort = els.sortSelect.value;
      refreshData();
    });

    els.searchInput.addEventListener('input', () => {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        searchTimer = null;
        state.filters.q = els.searchInput.value;
        refreshData();
      }, 200);
    });

    // 列表操作（事件委托）
    els.taskList.addEventListener('change', (event) => {
      const checkbox = event.target.closest('input[type="checkbox"]');
      if (!checkbox) return;
      const item = checkbox.closest('.task-item');
      if (!item) return;
      const task = state.tasks.find((t) => t.id === Number(item.dataset.taskId));
      if (task) handleToggleTask(task, checkbox);
    });

    els.taskList.addEventListener('click', (event) => {
      const item = event.target.closest('.task-item');
      if (!item) return;
      const task = state.tasks.find((t) => t.id === Number(item.dataset.taskId));
      if (!task) return;

      if (event.target.closest('.edit-task')) {
        openTaskDialog(task);
      } else if (event.target.closest('.delete-task')) {
        handleDeleteTask(task);
      }
    });

    // 空状态 / 清除已完成 / 重试
    els.emptyAction.addEventListener('click', () => {
      const action = els.emptyAction.dataset.action;
      if (action === 'clear-filters') {
        resetListFilters();
        refreshData();
      } else if (action === 'new-task') {
        openTaskDialog(null);
      }
    });

    els.clearCompletedBtn.addEventListener('click', handleClearCompleted);

    els.retryBtn.addEventListener('click', () => {
      state.loaded = false;
      state.loadError = null;
      render();
      refreshData();
    });

    // 任务对话框
    els.taskDialogClose.addEventListener('click', closeTaskDialog);
    els.taskCancelBtn.addEventListener('click', closeTaskDialog);
    els.taskDialog.addEventListener('click', (event) => {
      if (event.target === els.taskDialog) closeTaskDialog();
    });
    els.taskDialog.addEventListener('cancel', (event) => {
      if (els.taskSubmitBtn.disabled) event.preventDefault();
    });
    els.taskDialog.addEventListener('close', () => {
      state.editingTaskId = null;
    });
    els.taskForm.addEventListener('submit', submitTaskForm);
    els.taskTitle.addEventListener('input', () => {
      updateTitleCounter();
      if (els.taskDialog.querySelector('#taskFormError:not(.hidden)')) clearTaskError();
    });

    // 项目对话框
    els.projectDialogClose.addEventListener('click', closeProjectDialog);
    els.projectCancelBtn.addEventListener('click', closeProjectDialog);
    els.projectDialog.addEventListener('click', (event) => {
      if (event.target === els.projectDialog) closeProjectDialog();
    });
    els.projectDialog.addEventListener('cancel', (event) => {
      if (els.projectSubmitBtn.disabled) event.preventDefault();
    });
    els.projectDialog.addEventListener('close', () => {
      state.editingProjectId = null;
    });
    els.projectForm.addEventListener('submit', submitProjectForm);
    els.projectName.addEventListener('input', () => {
      updateProjectNameCounter();
      if (!els.projectFormError.classList.contains('hidden')) clearProjectError();
    });

    // 确认对话框
    els.confirmForm.addEventListener('submit', (event) => {
      event.preventDefault();
      settleConfirm(true);
    });
    els.confirmCancel.addEventListener('click', () => settleConfirm(false));
    els.confirmDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      settleConfirm(false);
    });
    els.confirmDialog.addEventListener('click', (event) => {
      if (event.target === els.confirmDialog) settleConfirm(false);
    });
    els.confirmDialog.addEventListener('close', () => {
      if (confirmResolver) {
        const resolve = confirmResolver;
        confirmResolver = null;
        resolve(false);
      }
    });
  }

  // ==================== 启动 ====================

  buildColorSwatches();
  bindEvents();
  render();
  refreshData();
})();
