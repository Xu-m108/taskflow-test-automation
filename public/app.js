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

  const PRIORITY_LABELS = { high: '高优先级', medium: '中优先级', low: '低优先级' };
  const PRIORITY_SHORT = { high: '高', medium: '中', low: '低' };
  const PRIORITY_ORDER = ['high', 'medium', 'low'];
  const WEEKDAY_NAMES = ['一', '二', '三', '四', '五', '六', '日'];
  const WEEKDAY_FROM_CHAR = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };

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
    repeat:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17 3.5l3 3-3 3M4 11V8.5A2 2 0 0 1 6 6.5h14M7 20.5l-3-3 3-3M20 13v2.5a2 2 0 0 1-2 2H4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bell:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 5 2 6 2 6h-15s2-1 2-6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 19a2.2 2.2 0 0 0 4 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    view:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4.5h12v15l-6-3.6-6 3.6v-15z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    checklist:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 6.5h11M9 12h11M9 17.5h11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3.5 6.5l1.2 1.2 2-2.2M3.5 12l1.2 1.2 2-2.2M3.5 17.5l1.2 1.2 2-2.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  };

  const $ = (selector) => document.querySelector(selector);

  const els = {
    sidebar: $('#sidebar'),
    sidebarScroll: $('#sidebarScroll'),
    sidebarClose: $('#sidebarClose'),
    sidebarBackdrop: $('#sidebarBackdrop'),
    menuBtn: $('#menuBtn'),
    allTasksBtn: $('#allTasksBtn'),
    navAllCount: $('#navAllCount'),
    navTodayBtn: $('#navTodayBtn'),
    navUpcomingBtn: $('#navUpcomingBtn'),
    navOverdueBtn: $('#navOverdueBtn'),
    navCalendarBtn: $('#navCalendarBtn'),
    navTodayCount: $('#navTodayCount'),
    navUpcomingCount: $('#navUpcomingCount'),
    navOverdueCount: $('#navOverdueCount'),
    savedViewsSection: $('#savedViewsSection'),
    savedViewList: $('#savedViewList'),
    addProjectBtn: $('#addProjectBtn'),
    projectList: $('#projectList'),
    progressLabel: $('#progressLabel'),
    progressText: $('#progressText'),
    progressFill: $('#progressFill'),
    progressHint: $('#progressHint'),
    progressBar: $('#progressBar'),

    searchInput: $('#searchInput'),
    newTaskBtn: $('#newTaskBtn'),
    newTaskMenuBtn: $('#newTaskMenuBtn'),
    newTaskMenu: $('#newTaskMenu'),
    newFromTemplateBtn: $('#newFromTemplateBtn'),
    manageTemplatesBtn: $('#manageTemplatesBtn'),
    reminderBtn: $('#reminderBtn'),
    reminderUnread: $('#reminderUnread'),
    moreBtn: $('#moreBtn'),
    moreMenu: $('#moreMenu'),
    openDataDialogBtn: $('#openDataDialogBtn'),

    pageEyebrow: $('#pageEyebrow'),
    pageTitle: $('#pageTitle'),
    pageSubtitle: $('#pageSubtitle'),
    viewModBar: $('#viewModBar'),
    restoreViewBtn: $('#restoreViewBtn'),
    updateViewBtn: $('#updateViewBtn'),
    statsGrid: $('#statsGrid'),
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

    taskPanel: $('#taskPanel'),
    quickAddWrap: $('#quickAddWrap'),
    quickAddForm: $('#quickAddForm'),
    quickAddInput: $('#quickAddInput'),
    quickAddPreview: $('#quickAddPreview'),
    quickAddSubmitBtn: $('#quickAddSubmitBtn'),

    tabButtons: Array.from(document.querySelectorAll('.tabs [role="tab"]')),
    priorityFilter: $('#priorityFilter'),
    sortSelect: $('#sortSelect'),
    filterBtn: $('#filterBtn'),
    filterBadge: $('#filterBadge'),
    filterPanel: $('#filterPanel'),
    filterProjects: $('#filterProjects'),
    filterPriorities: $('#filterPriorities'),
    dueFilterType: $('#dueFilterType'),
    dueCustomRange: $('#dueCustomRange'),
    dueFilterFrom: $('#dueFilterFrom'),
    dueFilterTo: $('#dueFilterTo'),
    clearFilterPanelBtn: $('#clearFilterPanelBtn'),
    saveViewBtn: $('#saveViewBtn'),
    filterChips: $('#filterChips'),
    resultCount: $('#resultCount'),
    batchManageBtn: $('#batchManageBtn'),
    clearCompletedBtn: $('#clearCompletedBtn'),
    batchBar: $('#batchBar'),
    batchCount: $('#batchCount'),
    batchSelectAllBtn: $('#batchSelectAllBtn'),
    batchExitBtn: $('#batchExitBtn'),
    batchMoveProject: $('#batchMoveProject'),
    batchPriority: $('#batchPriority'),
    batchDueDate: $('#batchDueDate'),
    batchSetDueBtn: $('#batchSetDueBtn'),
    batchClearDueBtn: $('#batchClearDueBtn'),
    loadingState: $('#loadingState'),
    taskList: $('#taskList'),
    emptyState: $('#emptyState'),
    emptyTitle: $('#emptyTitle'),
    emptyText: $('#emptyText'),
    emptyAction: $('#emptyAction'),
    emptyActionSecondary: $('#emptyActionSecondary'),

    calendarPanel: $('#calendarPanel'),
    calPrevBtn: $('#calPrevBtn'),
    calNextBtn: $('#calNextBtn'),
    calTodayBtn: $('#calTodayBtn'),
    calTitle: $('#calTitle'),
    calProjectFilter: $('#calProjectFilter'),
    calShowCompleted: $('#calShowCompleted'),
    calendarLoading: $('#calendarLoading'),
    calendarGridWrap: $('#calendarGridWrap'),
    calendarAgenda: $('#calendarAgenda'),
    unscheduledPanel: $('#unscheduledPanel'),
    unscheduledToggle: $('#unscheduledToggle'),
    unscheduledCount: $('#unscheduledCount'),
    unscheduledList: $('#unscheduledList'),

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
    taskDueTime: $('#taskDueTime'),
    taskRepeatType: $('#taskRepeatType'),
    repeatDetails: $('#repeatDetails'),
    repeatWeekdaysField: $('#repeatWeekdaysField'),
    repeatWeekdays: $('#repeatWeekdays'),
    repeatMonthDayField: $('#repeatMonthDayField'),
    repeatMonthDay: $('#repeatMonthDay'),
    repeatLastDay: $('#repeatLastDay'),
    taskRepeatEnd: $('#taskRepeatEnd'),
    taskReminder: $('#taskReminder'),
    reminderCustomField: $('#reminderCustomField'),
    taskReminderCustom: $('#taskReminderCustom'),
    taskReminderHint: $('#taskReminderHint'),
    taskSubtasksList: $('#taskSubtasksList'),
    subtaskCounter: $('#subtaskCounter'),
    taskSubtaskInput: $('#taskSubtaskInput'),
    addSubtaskBtn: $('#addSubtaskBtn'),
    taskCancelBtn: $('#taskCancelBtn'),
    taskSubmitBtn: $('#taskSubmitBtn'),

    repeatDeleteDialog: $('#repeatDeleteDialog'),
    repeatDeleteClose: $('#repeatDeleteClose'),
    repeatDeleteMessage: $('#repeatDeleteMessage'),
    repeatSkipBtn: $('#repeatSkipBtn'),
    repeatEndBtn: $('#repeatEndBtn'),
    repeatCancelBtn: $('#repeatCancelBtn'),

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

    viewNameDialog: $('#viewNameDialog'),
    viewNameForm: $('#viewNameForm'),
    viewNameTitle: $('#viewNameTitle'),
    viewNameClose: $('#viewNameClose'),
    viewNameError: $('#viewNameError'),
    viewNameInput: $('#viewNameInput'),
    viewNameCounter: $('#viewNameCounter'),
    viewNameCancel: $('#viewNameCancel'),
    viewNameSubmit: $('#viewNameSubmit'),

    templatePickerDialog: $('#templatePickerDialog'),
    templatePickerClose: $('#templatePickerClose'),
    templatePickerTitle: $('#templatePickerTitle'),
    templateSearch: $('#templateSearch'),
    templatePickerList: $('#templatePickerList'),
    openTemplateManageFromPicker: $('#openTemplateManageFromPicker'),
    templatePickerCancel: $('#templatePickerCancel'),

    templateDialog: $('#templateDialog'),
    templateDialogClose: $('#templateDialogClose'),
    templateListWrap: $('#templateListWrap'),
    newTemplateBtn: $('#newTemplateBtn'),
    templateList: $('#templateList'),
    templateForm: $('#templateForm'),
    templateFormError: $('#templateFormError'),
    templateName: $('#templateName'),
    templateTitle: $('#templateTitle'),
    templateNotes: $('#templateNotes'),
    templateProject: $('#templateProject'),
    templatePriority: $('#templatePriority'),
    templateSubtasksList: $('#templateSubtasksList'),
    templateSubtaskCounter: $('#templateSubtaskCounter'),
    templateSubtaskInput: $('#templateSubtaskInput'),
    addTemplateSubtaskBtn: $('#addTemplateSubtaskBtn'),
    cancelTemplateEditBtn: $('#cancelTemplateEditBtn'),
    saveTemplateBtn: $('#saveTemplateBtn'),

    dataDialog: $('#dataDialog'),
    dataDialogClose: $('#dataDialogClose'),
    exportJsonBtn: $('#exportJsonBtn'),
    exportCsvBtn: $('#exportCsvBtn'),
    exportBeforeImportBtn: $('#exportBeforeImportBtn'),
    importFileInput: $('#importFileInput'),
    importFileName: $('#importFileName'),
    importError: $('#importError'),
    importConfirmCheck: $('#importConfirmCheck'),
    importBtn: $('#importBtn'),

    calendarDayDialog: $('#calendarDayDialog'),
    calendarDayClose: $('#calendarDayClose'),
    calendarDayTitle: $('#calendarDayTitle'),
    calendarDayList: $('#calendarDayList'),

    confirmDialog: $('#confirmDialog'),
    confirmForm: $('#confirmForm'),
    confirmTitle: $('#confirmTitle'),
    confirmMessage: $('#confirmMessage'),
    confirmCancel: $('#confirmCancel'),
    confirmOk: $('#confirmOk'),

    reminderPanel: $('#reminderPanel'),
    readAllRemindersBtn: $('#readAllRemindersBtn'),
    reminderList: $('#reminderList'),
    enableBrowserNotifyBtn: $('#enableBrowserNotifyBtn'),
    notifyPermissionHint: $('#notifyPermissionHint'),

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

  function defaultStats() {
    return { total: 0, active: 0, completed: 0, overdue: 0, dueToday: 0, completionRate: 0 };
  }

  function defaultAdvanced() {
    return { projectIds: [], priorities: [], dueType: 'any', dueFrom: '', dueTo: '' };
  }

  const state = {
    projects: [],
    tasks: [],
    stats: { total: 0, active: 0, completed: 0, overdue: 0, dueToday: 0, completionRate: 0 },
    savedViews: [],
    templates: [],
    navCounts: { today: 0, upcoming: 0, overdue: 0, views: {} },
    view: { type: 'all', id: null },
    filters: {
      status: 'all',
      priority: 'all',
      sort: 'created_desc',
      projectId: null,
      q: '',
      advanced: defaultAdvanced(),
      savedModified: false,
    },
    filterPanelOpen: false,
    openViewMenuId: null,
    loaded: false,
    loadError: null,
    refreshSeq: 0,
    editingTaskId: null,
    editingProjectId: null,
    dialogSubtasks: [],
    nextSubtaskKey: 1,
    viewDialogMode: 'create',
    renamingViewId: null,
    templateEditingId: null,
    templateSubtasks: [],
    nextTemplateSubtaskKey: 1,
    batchMode: false,
    selectedTaskIds: new Set(),
    batchWorking: false,
    expandedSubtasks: new Set(),
    highlightTaskId: null,
    importFile: null,
    calendar: {
      month: '',
      projectId: 'all',
      showCompleted: false,
      expandedUnscheduled: true,
    },
    calendarTasks: [],
    calendarUnscheduled: [],
    reminders: [],
    unreadReminders: 0,
    reminderPanelOpen: false,
    draggingTaskId: null,
  };

  let searchTimer = null;
  let confirmResolver = null;
  let repeatDeleteResolver = null;
  let activeUndoToast = null;
  let quickAddComposing = false;
  let reminderTimer = null;
  let highlightTimer = null;
  let pollInFlight = false;

  // ==================== 日期 / 时间工具 ====================

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateString(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayString() {
    return toDateString(new Date());
  }

  function nowTimeString() {
    const now = new Date();
    return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }

  function nowLocalString() {
    return `${todayString()}T${nowTimeString()}`;
  }

  function addDaysString(offset, baseDate = todayString()) {
    const [y, m, d] = baseDate.split('-').map(Number);
    return toDateString(new Date(y, m - 1, d + offset));
  }

  function addMinutesToLocal(localDateTime, minutes) {
    const [datePart, timePart] = localDateTime.split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    const [hh, mm] = timePart.split(':').map(Number);
    const date = new Date(y, m - 1, d, hh, mm + minutes);
    return `${toDateString(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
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

  function isoWeekday(dateString) {
    const [y, m, d] = dateString.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return weekday === 0 ? 7 : weekday;
  }

  function formatLocalDateTime(localDateTime) {
    const date = localDateTime.slice(0, 10);
    const time = localDateTime.slice(11, 16);
    const today = todayString();
    const tomorrow = addDaysString(1);
    if (date === today) return `今天 ${time}`;
    if (date === tomorrow) return `明天 ${time}`;
    return `${formatMonthDay(date)} ${time}`;
  }

  function formatDueDateTime(dueDate, dueTime) {
    if (!dueDate) return '';
    return dueTime ? `${formatMonthDay(dueDate)} ${dueTime}` : `${formatMonthDay(dueDate)}`;
  }

  function computeReminderTimeLocal(dueDate, dueTime, offset) {
    const anchor = `${dueDate}T${dueTime || '09:00'}`;
    return addMinutesToLocal(anchor, -Number(offset || 0));
  }

  function reminderOffsetLabel(offset) {
    const value = Number(offset);
    if (value === 0) return '准时提醒';
    if (value === 10) return '提前 10 分钟';
    if (value === 30) return '提前 30 分钟';
    if (value === 60) return '提前 1 小时';
    if (value === 1440) return '提前 1 天';
    if (value % 1440 === 0) return `提前 ${value / 1440} 天`;
    if (value % 60 === 0) return `提前 ${value / 60} 小时`;
    return `提前 ${value} 分钟`;
  }

  function formatRecurrence(recurrence) {
    if (!recurrence) return '';
    if (recurrence.type === 'daily') return '每天';
    if (recurrence.type === 'weekly') {
      const days = recurrence.weekdays || [];
      return `每周${days.map((d) => WEEKDAY_NAMES[d - 1]).join('、')}`;
    }
    if (recurrence.type === 'monthly') {
      if (recurrence.lastDay) return '每月最后一天';
      return `每月${recurrence.day}日`;
    }
    return '';
  }

  function recurrenceSummary(recurrence) {
    if (!recurrence) return '';
    return recurrence.endDate ? `${formatRecurrence(recurrence)}（至 ${recurrence.endDate}）` : formatRecurrence(recurrence);
  }

  function isOverdueTask(task) {
    if (!task || task.completed || !task.dueDate) return false;
    const today = todayString();
    if (task.dueDate < today) return true;
    return task.dueDate === today && Boolean(task.dueTime) && task.dueTime < nowTimeString();
  }

  function getDueInfo(task) {
    if (!task.dueDate) return null;
    const today = todayString();
    const tomorrow = addDaysString(1);
    if (task.completed) {
      return task.dueTime
        ? { label: `${formatMonthDay(task.dueDate)} ${task.dueTime}`, cls: '' }
        : { label: `${formatMonthDay(task.dueDate)} 截止`, cls: '' };
    }
    if (isOverdueTask(task)) {
      return { label: `已逾期 · ${formatDueDateTime(task.dueDate, task.dueTime)}`, cls: 'overdue' };
    }
    if (task.dueDate === today) {
      return { label: task.dueTime ? `今天 ${task.dueTime}` : '今天到期', cls: 'today' };
    }
    if (task.dueDate === tomorrow) {
      return { label: task.dueTime ? `明天 ${task.dueTime}` : '明天到期', cls: 'soon' };
    }
    return {
      label: task.dueTime ? `${formatMonthDay(task.dueDate)} ${task.dueTime}` : `${formatMonthDay(task.dueDate)} 到期`,
      cls: '',
    };
  }

  function taskMatchesDateScope(task, scope) {
    if (!task.dueDate) return false;
    const today = todayString();
    if (scope === 'today') return task.dueDate === today;
    if (scope === 'upcoming') {
      return task.dueDate >= addDaysString(1) && task.dueDate <= addDaysString(7);
    }
    if (scope === 'overdue') return isOverdueTask(task);
    return false;
  }

  function safeColor(color) {
    return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#4f46e5';
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function truncateText(text, length) {
    const chars = Array.from(String(text || ''));
    return chars.length > length ? `${chars.slice(0, length).join('')}…` : String(text || '');
  }

  // ==================== API ====================

  async function apiRequest(path, { method = 'GET', body } = {}) {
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
    if (response.status === 204) return { data: null, response };
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      const err = data && data.error ? data.error : {};
      throw new ApiError(err.message || `请求失败（${response.status}）`, response.status, err.code || '', err.fields || null);
    }
    return { data, response };
  }

  async function api(path, options) {
    const { data } = await apiRequest(path, options);
    return data;
  }

  // ==================== 视图状态辅助 ====================

  function currentProject() {
    if (state.view.type !== 'project') return null;
    return state.projects.find((p) => p.id === state.view.id) || null;
  }

  function currentSavedView() {
    if (state.view.type !== 'saved') return null;
    return state.savedViews.find((v) => v.id === state.view.id) || null;
  }

  function effectiveDueType(advanced = state.filters.advanced) {
    if (advanced.dueType === 'custom' && !advanced.dueFrom && !advanced.dueTo) return 'any';
    return advanced.dueType;
  }

  function hasAdvancedConditions(advanced = state.filters.advanced) {
    return (
      (advanced.projectIds && advanced.projectIds.length > 0) ||
      (advanced.priorities && advanced.priorities.length > 0) ||
      effectiveDueType(advanced) !== 'any'
    );
  }

  function isAdvancedScopeActive() {
    return state.view.type === 'saved' || (state.view.type === 'all' && hasAdvancedConditions());
  }

  function countAdvancedConditions() {
    const a = state.filters.advanced;
    let count = 0;
    if (a.projectIds.length > 0) count += 1;
    if (a.priorities.length > 0) count += 1;
    if (effectiveDueType(a) !== 'any') count += 1;
    return count;
  }

  function definitionHasNonDefault(def) {
    return (
      def.projectIds.length > 0 ||
      def.priorities.length > 0 ||
      (def.dueType !== 'any' && !(def.dueType === 'custom' && !def.dueFrom && !def.dueTo)) ||
      def.status !== 'all' ||
      def.sort !== 'created_desc'
    );
  }

  function currentFiltersDefinition() {
    const f = state.filters;
    const a = f.advanced;
    return {
      projectIds: [...a.projectIds],
      priorities: [...a.priorities],
      dueType: effectiveDueType(a),
      dueFrom: effectiveDueType(a) === 'custom' ? a.dueFrom || null : null,
      dueTo: effectiveDueType(a) === 'custom' ? a.dueTo || null : null,
      status: f.status,
      sort: f.sort,
    };
  }

  function normalizeDefinition(def) {
    const d = def || {};
    const dueType = d.dueType || 'any';
    return {
      projectIds: Array.isArray(d.projectIds) ? [...d.projectIds].map(Number).sort((a, b) => a - b) : [],
      priorities: Array.isArray(d.priorities) ? [...new Set(d.priorities)] : [],
      dueType,
      dueFrom: dueType === 'custom' ? d.dueFrom || null : null,
      dueTo: dueType === 'custom' ? d.dueTo || null : null,
      status: d.status || 'all',
      sort: d.sort || 'created_desc',
    };
  }

  function clearAdvanced() {
    state.filters.advanced = defaultAdvanced();
    state.filters.priority = 'all';
  }

  function makeProjectDefaultId() {
    if (state.view.type === 'project') return state.view.id;
    if (state.view.type === 'calendar' && state.calendar.projectId !== 'all') return Number(state.calendar.projectId);
    const work = state.projects.find((p) => p.name === '工作');
    return work ? work.id : state.projects[0]?.id ?? null;
  }

  function markSavedModified() {
    if (state.view.type === 'saved') state.filters.savedModified = true;
  }

  function clearSearchInput() {
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
    els.searchInput.value = '';
    state.filters.q = '';
  }

  function resetListFilters() {
    state.filters.status = 'all';
    state.filters.priority = 'all';
    clearSearchInput();
  }

  function resetAllFiltersForNavigation() {
    resetListFilters();
    state.filters.projectId = null;
    state.filters.advanced = defaultAdvanced();
    state.filters.savedModified = false;
    state.filterPanelOpen = false;
    state.openViewMenuId = null;
    state.batchMode = false;
    state.selectedTaskIds.clear();
  }

  function setView(view, { projectId = null } = {}) {
    state.view = view;
    if (view.type === 'project') {
      state.filters.projectId = projectId ?? view.id;
    } else {
      state.filters.projectId = null;
    }
  }

  function clearSavedViewURL() {
    const url = new URL(window.location.href);
    if (url.searchParams.has('view')) {
      url.searchParams.delete('view');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }

  function setSavedViewURL(id) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', String(id));
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }

  function applySavedViewToState(saved) {
    const def = normalizeDefinition(saved.definition);
    setView({ type: 'saved', id: saved.id });
    state.filters.advanced = {
      projectIds: [...def.projectIds],
      priorities: [...def.priorities],
      dueType: def.dueType,
      dueFrom: def.dueFrom || '',
      dueTo: def.dueTo || '',
    };
    state.filters.status = def.status;
    state.filters.sort = def.sort;
    state.filters.priority = 'all';
    clearSearchInput();
    state.filters.savedModified = false;
    state.filterPanelOpen = false;
    state.openViewMenuId = null;
    state.batchMode = false;
    state.selectedTaskIds.clear();
  }

  // ==================== 查询构建 ====================

  function appendAdvancedParams(params, includeStatus = true) {
    const f = state.filters;
    const a = f.advanced;
    if (a.projectIds.length > 0) params.set('projectIds', a.projectIds.join(','));
    if (a.priorities.length > 0) params.set('priority', a.priorities.join(','));
    const due = effectiveDueType(a);
    if (due !== 'any') {
      params.set('dueType', due);
      if (due === 'custom') {
        if (a.dueFrom) params.set('dueFrom', a.dueFrom);
        if (a.dueTo) params.set('dueTo', a.dueTo);
      }
    }
    if (!includeStatus) return;
    if (f.status !== 'all') params.set('status', f.status);
    const q = f.q.trim();
    if (q) params.set('q', q);
    params.set('sort', f.sort);
  }

  function buildTaskQuery() {
    const p = new URLSearchParams();
    const f = state.filters;
    p.set('today', todayString());
    p.set('now', nowLocalString());
    if (['today', 'upcoming', 'overdue'].includes(state.view.type)) {
      p.set('dateScope', state.view.type);
      if (f.status !== 'all') p.set('status', f.status);
      if (f.priority !== 'all') p.set('priority', f.priority);
      const q = f.q.trim();
      if (q) p.set('q', q);
      p.set('sort', f.sort);
      return p;
    }
    if (state.view.type === 'calendar') {
      const range = calendarGridRange(state.calendar.month);
      p.set('dueType', 'custom');
      p.set('dueFrom', range.start);
      p.set('dueTo', range.end);
      if (state.calendar.projectId !== 'all') p.set('projectId', state.calendar.projectId);
      p.set('status', 'all');
      p.set('sort', 'due_asc');
      return p;
    }
    if (isAdvancedScopeActive()) {
      appendAdvancedParams(p);
      return p;
    }
    if (state.view.type === 'project') p.set('projectId', String(state.view.id));
    if (f.status !== 'all') p.set('status', f.status);
    if (f.priority !== 'all') p.set('priority', f.priority);
    const q = f.q.trim();
    if (q) p.set('q', q);
    p.set('sort', f.sort);
    return p;
  }

  function buildStatsQuery() {
    const p = new URLSearchParams({ today: todayString(), now: nowLocalString() });
    if (['today', 'upcoming', 'overdue'].includes(state.view.type)) {
      p.set('dateScope', state.view.type);
    } else if (isAdvancedScopeActive()) {
      appendAdvancedParams(p, false);
    } else if (state.view.type === 'project') {
      p.set('projectId', String(state.view.id));
    }
    return p;
  }

  // ==================== 数据刷新 ====================

  async function refreshData() {
    const seq = ++state.refreshSeq;
    const isCalendar = state.view.type === 'calendar';
    try {
      const projectId = state.view.type === 'project' ? state.view.id : null;
      const statsParams = buildStatsQuery();
      const taskParams = buildTaskQuery();
      const requests = [
        api('/projects'),
        api(`/stats?${statsParams.toString()}`),
        api(`/tasks?${taskParams.toString()}`),
        api(`/nav-counts?${new URLSearchParams({ today: todayString(), now: nowLocalString() }).toString()}`),
      ];
      if (isCalendar) {
        const unsched = new URLSearchParams({
          today: todayString(),
          now: nowLocalString(),
          status: 'active',
          dueType: 'none',
          sort: 'due_asc',
        });
        if (state.calendar.projectId !== 'all') unsched.set('projectId', state.calendar.projectId);
        requests.push(api(`/tasks?${unsched.toString()}`));
      }
      const [projectsRes, statsRes, tasksRes, navRes, unscheduledRes] = await Promise.all(requests);
      if (seq !== state.refreshSeq) return false;

      state.projects = projectsRes.projects;
      state.stats = statsRes;
      state.navCounts = navRes;
      if (isCalendar) {
        state.calendarTasks = tasksRes.tasks;
        state.calendarUnscheduled = unscheduledRes ? unscheduledRes.tasks : [];
      } else {
        state.tasks = tasksRes.tasks;
      }
      state.loaded = true;
      state.loadError = null;

      if (state.view.type === 'project' && !state.projects.some((p) => p.id === state.view.id)) {
        setView({ type: 'all', id: null });
        resetAllFiltersForNavigation();
        return refreshData();
      }
      if (state.view.type === 'saved' && state.savedViews.length > 0 && !currentSavedView()) {
        setView({ type: 'all', id: null });
        resetAllFiltersForNavigation();
        clearSavedViewURL();
        return refreshData();
      }
      // 批量模式下，如果刷新后列表里已经没有已选项，同步清理选择集合
      if (state.batchMode) {
        const visible = new Set(state.tasks.map((t) => t.id));
        for (const id of [...state.selectedTaskIds]) {
          if (!visible.has(id)) state.selectedTaskIds.delete(id);
        }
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

  async function loadViews() {
    try {
      const data = await api('/views');
      state.savedViews = data.views;
    } catch {
      // 保持已有视图数据
    }
  }

  async function loadTemplates() {
    try {
      const data = await api('/templates');
      state.templates = data.templates;
    } catch {
      // 保持已有模板数据
    }
  }

  // ==================== 快速添加解析 ====================

  function makeValidDate(y, m, d) {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
    if (y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  function matchDateInText(text, today) {
    let m;
    m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
    if (m) {
      const date = makeValidDate(Number(m[1]), Number(m[2]), Number(m[3]));
      if (date) return { date, index: m.index, length: m[0].length };
    }
    m = /(\d{4})年(\d{1,2})月(\d{1,2})[日号]/.exec(text);
    if (m) {
      const date = makeValidDate(Number(m[1]), Number(m[2]), Number(m[3]));
      if (date) return { date, index: m.index, length: m[0].length };
    }
    m = /(\d{1,2})月(\d{1,2})[日号]/.exec(text);
    if (m) {
      const month = Number(m[1]);
      const day = Number(m[2]);
      let year = Number(today.slice(0, 4));
      let date = makeValidDate(year, month, day);
      if (!date) return null;
      if (date < today) {
        year += 1;
        date = makeValidDate(year, month, day);
      }
      if (!date) return null;
      return { date, index: m.index, length: m[0].length };
    }
    m = /下周([一二三四五六日天])/.exec(text);
    if (m) {
      const target = WEEKDAY_FROM_CHAR[m[1]];
      const current = isoWeekday(today);
      const nextMonday = addDaysString(8 - current, today);
      const date = addDaysString(target - 1, nextMonday);
      return { date, index: m.index, length: m[0].length };
    }
    m = /(?:周|星期|礼拜)([一二三四五六日天])/.exec(text);
    if (m) {
      const target = WEEKDAY_FROM_CHAR[m[1]];
      const current = isoWeekday(today);
      const delta = (target - current + 7) % 7;
      return { date: addDaysString(delta, today), index: m.index, length: m[0].length };
    }
    m = /(今天|明天|后天)/.exec(text);
    if (m) {
      const offset = m[1] === '今天' ? 0 : m[1] === '明天' ? 1 : 2;
      return { date: addDaysString(offset, today), index: m.index, length: m[0].length };
    }
    return null;
  }

  function matchTimeInText(text) {
    let m;
    m = /(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/.exec(text);
    if (m) {
      return { time: `${pad2(Number(m[1]))}:${m[2]}`, index: m.index, length: m[0].length };
    }
    m = /(上午|下午|晚上|中午)?\s*(\d{1,2})点(半)?/.exec(text);
    if (!m) return null;
    let hour = Number(m[2]);
    const period = m[1] || '';
    if (hour > 23) return null;
    if (period) {
      if (period === '上午') hour = hour === 12 ? 0 : hour;
      else if (period === '下午' || period === '晚上') hour = hour < 12 ? hour + 12 : hour;
      else if (period === '中午') hour = hour === 12 ? 12 : hour < 11 ? hour + 12 : hour;
    }
    if (hour < 0 || hour > 23) return null;
    const minutes = m[3] ? 30 : 0;
    return { time: `${pad2(hour)}:${pad2(minutes)}`, index: m.index, length: m[0].length };
  }

  function parseQuickAdd(raw, defaultProjectId) {
    const original = String(raw || '').trim();
    if (!original) return { empty: true };
    if (original.length > 200) return { valid: false, error: '输入内容不能超过 200 字符', chips: [] };

    const today = todayString();
    const rawTokens = original.split(/\s+/).filter(Boolean);
    // 合并「#项目 名」形式：项目名含空格时按最长前缀匹配当前项目
    const sortedProjects = [...state.projects].sort((a, b) => b.name.length - a.name.length);
    const tokens = [];
    for (let index = 0; index < rawTokens.length; ) {
      const token = rawTokens[index];
      if (token.startsWith('#') && token.length > 1) {
        const rest = rawTokens.slice(index).join(' ');
        const restLower = rest.toLowerCase();
        const matched = sortedProjects.find((project) => {
          const prefix = `#${project.name}`;
          if (!restLower.startsWith(prefix.toLowerCase())) return false;
          const nextChar = rest[prefix.length];
          return nextChar === undefined || /\s/.test(nextChar);
        });
        if (matched) {
          tokens.push(`#${matched.name}`);
          index += Math.max(1, matched.name.split(/\s+/).length);
          continue;
        }
      }
      tokens.push(token);
      index += 1;
    }
    const titleTokens = [];
    let dueDate = null;
    let dueTime = null;
    let explicitProject = null;
    let explicitPriority = null;
    let unknownProject = null;
    let pendingReminder = null;
    const pendingReminderTokens = [];

    for (const originalToken of tokens) {
      if (!originalToken) continue;
      let token = originalToken;

      // 优先级：!高 / ！高
      const priorityMatch = /^[!！](高|中|低)(?:优先级)?$/.exec(token);
      if (priorityMatch && !explicitPriority) {
        explicitPriority = { 高: 'high', 中: 'medium', 低: 'low' }[priorityMatch[1]];
        continue;
      }

      // 项目：#工作
      if (token.startsWith('#') && token.length > 1) {
        const name = token.slice(1);
        const match = state.projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
        if (match && !explicitProject) {
          explicitProject = match;
          continue;
        }
        if (!match) {
          unknownProject = name;
          continue;
        }
        titleTokens.push(originalToken);
        continue;
      }

      // 以「每」开头的重复表达不解析为日期，完整保留在标题中
      if (token.startsWith('每')) {
        titleTokens.push(originalToken);
        continue;
      }

      let changed = false;
      let working = token;
      let tokenReminder = null;

      // 提醒表达
      const offsetMatch = /提前(\d+)(分钟|小时|天)提醒我?/.exec(working);
      if (offsetMatch) {
        const multiplier = { 分钟: 1, 小时: 60, 天: 1440 }[offsetMatch[2]];
        const minutes = Number(offsetMatch[1]) * multiplier;
        if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 10080) {
          tokenReminder = { offset: minutes, raw: offsetMatch[0] };
          working = working.replace(offsetMatch[0], ' ').trim();
          changed = true;
        }
      } else if (/^(?:到时|记得|请)?提醒我?$/.test(working) && working !== '提醒') {
        tokenReminder = { offset: 0, raw: working };
        working = '';
        changed = true;
      }

      // 日期与时间
      if (working) {
        if (!dueDate) {
          const dateMatch = matchDateInText(working, today);
          if (dateMatch) {
            dueDate = dateMatch.date;
            working = (working.slice(0, dateMatch.index) + ' ' + working.slice(dateMatch.index + dateMatch.length)).trim();
            changed = true;
          }
        }
        if (!dueTime) {
          const timeMatch = matchTimeInText(working);
          if (timeMatch) {
            dueTime = timeMatch.time;
            working = (working.slice(0, timeMatch.index) + ' ' + working.slice(timeMatch.index + timeMatch.length)).trim();
            changed = true;
          }
        }
      }

      // 去掉时间/日期后面的口语填充词（如「明天下午3点前」的「前」）
      if (changed) {
        working = working.replace(/\s+/g, ' ').trim();
        working = working.replace(/^(?:之前|以前|截止到|截止前|截止|前)/, '').trim();
        if (working === '前' || working === '之前' || working === '以前') working = '';
      }

      if (working) titleTokens.push(working);
      if (tokenReminder) {
        pendingReminderTokens.push(tokenReminder);
      }
    }

    if (dueTime && !dueDate) dueDate = today;

    let reminderOffset = null;
    for (const reminder of pendingReminderTokens) {
      if (dueDate && reminderOffset === null) reminderOffset = reminder.offset;
      else if (!dueDate) titleTokens.push(reminder.raw);
    }

    if (unknownProject) {
      return {
        valid: false,
        error: `未找到项目“${unknownProject}”`,
        unknownProject,
        chips: [{ text: `未找到项目“${unknownProject}”`, warn: true }],
      };
    }

    const title = titleTokens.join(' ').replace(/\s+/g, ' ').trim();
    if (!title) return { valid: false, error: '请输入任务标题', chips: [] };
    if (title.length > 100) return { valid: false, error: '任务标题不能超过 100 个字符', chips: [] };

    const project =
      explicitProject ||
      state.projects.find((p) => p.id === defaultProjectId) ||
      state.projects.find((p) => p.name === '工作') ||
      state.projects[0] ||
      null;
    const priority = explicitPriority || 'medium';

    const chips = [];
    if (dueDate) {
      const today = todayString();
      const dateLabel = dueDate === today ? '今天' : dueDate === addDaysString(1) ? '明天' : formatMonthDay(dueDate);
      chips.push({ text: `截止 ${dateLabel}${dueTime ? ` ${dueTime}` : '（全天）'}` });
    }
    if (project) chips.push({ text: `项目 ${project.name}` });
    chips.push({ text: `${PRIORITY_SHORT[priority]}优先级` });
    if (reminderOffset !== null) chips.push({ text: reminderOffsetLabel(reminderOffset) });

    return {
      valid: true,
      title,
      chips,
      fields: {
        projectId: project ? project.id : null,
        priority,
        dueDate,
        dueTime,
        reminderOffset,
      },
    };
  }

  function renderQuickAddPreview() {
    const raw = els.quickAddInput.value;
    if (!raw.trim()) {
      els.quickAddPreview.classList.add('hidden');
      els.quickAddPreview.textContent = '';
      els.quickAddInput.removeAttribute('aria-invalid');
      return;
    }
    const parsed = parseQuickAdd(raw, makeProjectDefaultId());
    els.quickAddPreview.textContent = '';
    if (parsed.empty) {
      els.quickAddPreview.classList.add('hidden');
      return;
    }
    if (!parsed.valid) {
      const chip = document.createElement('span');
      chip.className = 'quick-chip warn';
      chip.textContent = parsed.error;
      els.quickAddPreview.append(chip);
      els.quickAddPreview.classList.remove('hidden');
      return;
    }
    for (const item of parsed.chips) {
      const chip = document.createElement('span');
      chip.className = 'quick-chip';
      chip.textContent = item.text;
      els.quickAddPreview.append(chip);
    }
    const hint = document.createElement('span');
    hint.className = 'quick-preview-hint';
    hint.textContent = '按 Enter 添加';
    els.quickAddPreview.append(hint);
    els.quickAddPreview.classList.remove('hidden');
  }

  // ==================== Toast / 确认对话框 ====================

  function removeToastElement(toast) {
    if (!toast) return;
    const record = activeUndoToast && activeUndoToast.el === toast ? activeUndoToast : null;
    if (record) {
      if (record.timer) window.clearTimeout(record.timer);
      activeUndoToast = null;
    }
    if (toast.parentElement) toast.remove();
  }

  function showToast(message, type = 'success', options = {}) {
    const { undoToken = null, onUndo = null, duration = null } = options || {};
    const hasUndo = Boolean(undoToken || onUndo);
    const toast = document.createElement('div');
    toast.className = `toast${type === 'error' ? ' error' : ''}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const icon = document.createElement('span');
    icon.className = 'toast-icon';
    icon.innerHTML = type === 'error' ? ICONS.toastAlert : ICONS.toastCheck;
    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = message;
    toast.append(icon, text);

    let record = null;
    if (hasUndo) {
      if (activeUndoToast) {
        const old = activeUndoToast;
        activeUndoToast = null;
        if (old.timer) window.clearTimeout(old.timer);
        if (old.el && old.el.parentElement) old.el.remove();
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-undo';
      button.textContent = '撤销';
      toast.append(button);

      record = { el: toast, timer: null, used: false };
      activeUndoToast = record;

      button.addEventListener('click', async () => {
        if (record.used) return;
        record.used = true;
        button.disabled = true;
        button.textContent = '撤销中…';
        try {
          let ok = false;
          if (onUndo) {
            ok = await onUndo();
          } else if (undoToken) {
            await api(`/undo/${undoToken}`, { method: 'POST', body: { nowLocal: nowLocalString() } });
            ok = true;
          }
          if (!ok) throw new Error('撤销失败，请稍后重试');
          if (record.timer) window.clearTimeout(record.timer);
          if (toast.parentElement) toast.remove();
          if (activeUndoToast === record) activeUndoToast = null;
          await refreshData();
          showToast('已撤销');
        } catch (err) {
          button.disabled = false;
          button.textContent = '撤销';
          record.used = false;
          showToast(err.message || '撤销失败，请稍后重试', 'error');
        }
      });
    }

    els.toastContainer.append(toast);
    const ttl = duration ?? (hasUndo ? 5000 : 3200);
    const timer = window.setTimeout(() => {
      toast.classList.add('leaving');
      window.setTimeout(() => {
        if (toast.parentElement) toast.remove();
        if (record && activeUndoToast === record) activeUndoToast = null;
      }, 240);
    }, ttl);
    if (record) record.timer = timer;
  }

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

  function askRepeatDelete(task) {
    if (repeatDeleteResolver) {
      const previous = repeatDeleteResolver;
      repeatDeleteResolver = null;
      previous('cancel');
    }
    els.repeatDeleteMessage.textContent = `「${task.title}」是尚未完成的重复任务。请选择如何处理本次：跳过本次会保留重复并生成下一期；删除本次将结束该重复任务。`;
    els.repeatDeleteDialog.showModal();
    els.repeatCancelBtn.focus();
    return new Promise((resolve) => {
      repeatDeleteResolver = resolve;
    });
  }

  function settleRepeatDelete(value) {
    if (!repeatDeleteResolver) return;
    const resolve = repeatDeleteResolver;
    repeatDeleteResolver = null;
    if (els.repeatDeleteDialog.open) els.repeatDeleteDialog.close();
    resolve(value);
  }

  // ==================== 渲染：侧边栏 ====================

  function renderSidebar() {
    const project = currentProject();
    const totalTasks = state.projects.reduce((sum, p) => sum + p.taskCount, 0);
    els.navAllCount.textContent = String(totalTasks);

    const allActive = state.view.type === 'all';
    els.allTasksBtn.classList.toggle('active', allActive);
    if (allActive) els.allTasksBtn.setAttribute('aria-current', 'true');
    else els.allTasksBtn.removeAttribute('aria-current');

    const planButtons = [
      ['today', els.navTodayBtn],
      ['upcoming', els.navUpcomingBtn],
      ['overdue', els.navOverdueBtn],
      ['calendar', els.navCalendarBtn],
    ];
    els.navTodayCount.textContent = String(state.navCounts.today || 0);
    els.navUpcomingCount.textContent = String(state.navCounts.upcoming || 0);
    els.navOverdueCount.textContent = String(state.navCounts.overdue || 0);
    for (const [type, button] of planButtons) {
      const active = state.view.type === type;
      if (button) {
        button.classList.toggle('active', active);
        if (active) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      }
    }

    // 我的视图
    if (state.savedViews.length > 0) {
      els.savedViewsSection.classList.remove('hidden');
      els.savedViewList.textContent = '';
      for (const view of state.savedViews) {
        const active = state.view.type === 'saved' && state.view.id === view.id;
        const item = document.createElement('li');
        item.className = `saved-view-item${active ? ' active' : ''}`;
        item.dataset.viewId = String(view.id);

        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'saved-view-select';
        selectBtn.setAttribute('aria-label', `查看视图：${view.name}`);
        if (active) selectBtn.setAttribute('aria-current', 'true');

        const icon = document.createElement('span');
        icon.className = 'saved-view-icon';
        icon.innerHTML = ICONS.view;

        const name = document.createElement('span');
        name.className = 'saved-view-name';
        name.textContent = view.name;

        const count = document.createElement('span');
        count.className = 'saved-view-count';
        count.textContent = String(state.navCounts.views?.[view.id] ?? 0);

        selectBtn.append(icon, name, count);

        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'icon-btn tiny saved-view-more';
        moreBtn.setAttribute('aria-label', `视图操作：${view.name}`);
        moreBtn.title = '视图操作';
        moreBtn.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/></svg>';

        item.append(selectBtn, moreBtn);

        if (state.openViewMenuId === view.id) {
          const menu = document.createElement('div');
          menu.className = 'view-menu';
          menu.setAttribute('role', 'menu');
          menu.setAttribute('aria-label', `视图菜单：${view.name}`);
          const actions = [
            ['rename', '重命名', ''],
            ['update', '更新为当前筛选', ''],
            ['delete', '删除视图', 'danger'],
          ];
          for (const [action, label, cls] of actions) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'menuitem');
            btn.dataset.viewAction = action;
            btn.dataset.viewId = String(view.id);
            if (cls) btn.className = cls;
            btn.textContent = label;
            if (action === 'update' && !active) {
              btn.disabled = true;
              btn.title = '请先打开该视图并调整筛选';
            }
            menu.append(btn);
          }
          item.append(menu);
        }
        els.savedViewList.append(item);
      }
    } else {
      els.savedViewsSection.classList.add('hidden');
      els.savedViewList.textContent = '';
    }

    // 项目
    els.projectList.textContent = '';
    const canDelete = state.projects.length > 1;
    for (const p of state.projects) {
      const active = state.view.type === 'project' && state.view.id === p.id;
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

    // 完成进度
    const stats = state.stats;
    const rate = stats.completionRate || 0;
    els.progressText.textContent = `${rate}%`;
    els.progressFill.style.width = `${rate}%`;
    els.progressBar.setAttribute('aria-valuenow', String(rate));
    if (project) els.progressLabel.textContent = `${project.name} · 完成进度`;
    else if (state.view.type === 'today') els.progressLabel.textContent = '今天 · 完成进度';
    else if (state.view.type === 'upcoming') els.progressLabel.textContent = '即将到来 · 完成进度';
    else if (state.view.type === 'overdue') els.progressLabel.textContent = '已逾期 · 完成进度';
    else if (state.view.type === 'saved' && currentSavedView()) els.progressLabel.textContent = `${currentSavedView().name} · 完成进度`;
    else els.progressLabel.textContent = '全部任务 · 完成进度';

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
    const saved = currentSavedView();
    const stats = state.stats;

    if (!state.loaded && !state.loadError) {
      els.pageSubtitle.textContent = '正在加载任务…';
    } else if (state.view.type === 'project' && project) {
      els.pageEyebrow.textContent = '项目视图';
      els.pageTitle.textContent = project.name;
      els.pageSubtitle.textContent = `共 ${stats.total} 个任务 · ${stats.active} 个进行中 · ${stats.completed} 个已完成`;
    } else if (state.view.type === 'today') {
      els.pageEyebrow.textContent = '计划视图';
      els.pageTitle.textContent = '今天';
      els.pageSubtitle.textContent = `今天是 ${formatTodayLabel()} · 共 ${stats.total} 个任务，${stats.active} 个进行中`;
    } else if (state.view.type === 'upcoming') {
      els.pageEyebrow.textContent = '计划视图';
      els.pageTitle.textContent = '即将到来';
      els.pageSubtitle.textContent = `明天起 7 天内到期 · 共 ${stats.total} 个任务，${stats.active} 个进行中`;
    } else if (state.view.type === 'overdue') {
      els.pageEyebrow.textContent = '计划视图';
      els.pageTitle.textContent = '已逾期';
      els.pageSubtitle.textContent = `需要尽快处理 · 共 ${stats.total} 个逾期任务`;
    } else if (state.view.type === 'saved' && saved) {
      els.pageEyebrow.textContent = '自定义视图';
      els.pageTitle.textContent = saved.name;
      els.pageSubtitle.textContent = `共 ${stats.total} 个任务 · ${stats.active} 个进行中 · ${stats.completed} 个已完成`;
    } else if (state.view.type === 'calendar') {
      els.pageEyebrow.textContent = '计划视图';
      els.pageTitle.textContent = '日历';
      els.pageSubtitle.textContent = '按月查看任务分布，拖拽未完成、非重复的任务即可改期';
    } else {
      els.pageEyebrow.textContent = '任务总览';
      els.pageTitle.textContent = '所有任务';
      els.pageSubtitle.textContent = `今天是 ${formatTodayLabel()} · 共 ${stats.total} 个任务，${stats.active} 个进行中`;
    }

    const showModified = state.view.type === 'saved' && state.filters.savedModified;
    els.viewModBar.classList.toggle('hidden', !showModified);
  }

  function renderStats() {
    const stats = state.stats;
    const project = currentProject();

    els.statTotal.textContent = String(stats.total);
    els.statActive.textContent = String(stats.active);
    els.statCompleted.textContent = String(stats.completed);
    els.statOverdue.textContent = String(stats.overdue);

    if (project) els.statTotalSub.textContent = `项目「${project.name}」`;
    else if (state.view.type === 'today') els.statTotalSub.textContent = '今天到期';
    else if (state.view.type === 'upcoming') els.statTotalSub.textContent = '未来 7 天';
    else if (state.view.type === 'overdue') els.statTotalSub.textContent = '已逾期范围';
    else if (state.view.type === 'saved') els.statTotalSub.textContent = '自定义视图范围';
    else els.statTotalSub.textContent = '全部项目';

    els.statActiveSub.textContent = stats.dueToday > 0 ? `${stats.dueToday} 个今日到期` : '暂无今日到期';
    els.statCompletedSub.textContent = `完成率 ${stats.completionRate}%`;
    els.statOverdueSub.textContent = stats.overdue > 0 ? '需要尽快处理' : '没有逾期任务';
    els.overdueCard.classList.toggle('is-alert', stats.overdue > 0);
  }

  // ==================== 渲染：筛选 / chips / 批量栏 ====================

  function renderFilterChips() {
    const chips = [];
    const a = state.filters.advanced;
    const canShow = state.view.type === 'all' || state.view.type === 'saved';
    if (canShow) {
      if (a.projectIds.length > 0) {
        const names = a.projectIds
          .map((id) => state.projects.find((p) => p.id === id)?.name)
          .filter(Boolean);
        if (names.length) chips.push({ type: 'project', text: `项目：${names.join('、')}` });
      }
      if (a.priorities.length > 0) {
        chips.push({ type: 'priority', text: `优先级：${a.priorities.map((p) => PRIORITY_SHORT[p]).join('、')}` });
      }
      const due = effectiveDueType(a);
      if (due !== 'any') {
        const labels = {
          today: '今天',
          upcoming: '即将到来',
          overdue: '已逾期',
          none: '无截止日期',
          custom: `自定义 ${a.dueFrom || '不限'} 至 ${a.dueTo || '不限'}`,
        };
        chips.push({ type: 'due', text: `截止：${labels[due] || due}` });
      }
    }
    const q = state.filters.q.trim();
    if (q) chips.push({ type: 'q', text: `搜索：${truncateText(q, 18)}` });

    els.filterChips.textContent = '';
    if (chips.length === 0) {
      els.filterChips.classList.add('hidden');
      return;
    }
    els.filterChips.classList.remove('hidden');
    for (const chip of chips) {
      const span = document.createElement('span');
      span.className = 'filter-chip';
      const text = document.createElement('span');
      text.textContent = chip.text;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.chipType = chip.type;
      remove.setAttribute('aria-label', `移除筛选条件：${chip.text}`);
      remove.textContent = '×';
      span.append(text, remove);
      els.filterChips.append(span);
    }
  }

  function ensureFilterProjectsRendered() {
    const signature = state.projects.map((p) => `${p.id}:${p.name}`).join('|');
    if (els.filterProjects.dataset.signature === signature) return;
    els.filterProjects.dataset.signature = signature;
    els.filterProjects.textContent = '';
    for (const p of state.projects) {
      const label = document.createElement('label');
      label.className = 'check-pill';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = String(p.id);
      input.setAttribute('aria-label', `筛选项目：${p.name}`);
      const span = document.createElement('span');
      span.textContent = p.name;
      label.append(input, span);
      els.filterProjects.append(label);
    }
  }

  function ensureBatchControlsRendered() {
    const sig = state.projects.map((p) => `${p.id}:${p.name}`).join('|');
    if (els.batchMoveProject.dataset.signature === sig) return;
    els.batchMoveProject.dataset.signature = sig;
    const currentVal = els.batchMoveProject.value;
    els.batchMoveProject.textContent = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '移动到项目…';
    els.batchMoveProject.append(placeholder);
    for (const p of state.projects) {
      const option = document.createElement('option');
      option.value = String(p.id);
      option.textContent = p.name;
      els.batchMoveProject.append(option);
    }
    els.batchMoveProject.value = currentVal;
  }

  function renderBatchBar() {
    const show = state.batchMode && state.view.type !== 'calendar';
    els.batchBar.classList.toggle('hidden', !show);
    if (!show) return;
    const selectedCount = state.selectedTaskIds.size;
    els.batchCount.textContent = `已选 ${selectedCount} 项`;
    const allSelected = state.tasks.length > 0 && selectedCount === state.tasks.length;
    els.batchSelectAllBtn.textContent = allSelected ? '取消全选' : '全选当前列表';
    els.batchSelectAllBtn.disabled = state.tasks.length === 0;
    for (const btn of els.batchBar.querySelectorAll('[data-batch]')) {
      btn.disabled = selectedCount === 0 || state.batchWorking;
    }
    els.batchMoveProject.disabled = selectedCount === 0 || state.batchWorking;
    els.batchPriority.disabled = selectedCount === 0 || state.batchWorking;
    els.batchDueDate.disabled = selectedCount === 0 || state.batchWorking;
    els.batchSetDueBtn.disabled = selectedCount === 0 || state.batchWorking;
    els.batchClearDueBtn.disabled = selectedCount === 0 || state.batchWorking;
  }

  function renderFilters() {
    const f = state.filters;
    for (const btn of els.tabButtons) {
      const active = btn.dataset.status === f.status;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }

    const advancedActive = isAdvancedScopeActive();
    if (advancedActive) {
      els.priorityFilter.value = 'all';
      els.priorityFilter.disabled = true;
    } else {
      els.priorityFilter.disabled = false;
      if (els.priorityFilter.value !== f.priority) els.priorityFilter.value = f.priority;
    }
    if (els.sortSelect.value !== f.sort) els.sortSelect.value = f.sort;

    // 清除已完成仅在「所有任务 / 项目视图」出现，作用域沿用现有能力
    const showClear = state.view.type === 'all' || state.view.type === 'project';
    els.clearCompletedBtn.classList.toggle('hidden', !showClear);
    const completed = state.stats.completed;
    els.clearCompletedBtn.disabled = completed === 0;
    els.clearCompletedBtn.textContent = completed > 0 ? `清除已完成 (${completed})` : '清除已完成';

    // 筛选入口只在「所有任务 / 保存视图」出现
    const canFilter = state.view.type === 'all' || state.view.type === 'saved';
    els.filterBtn.classList.toggle('hidden', !canFilter);
    if (!canFilter) state.filterPanelOpen = false;
    els.filterBtn.setAttribute('aria-expanded', String(state.filterPanelOpen));
    els.filterBtn.classList.toggle('active', state.filterPanelOpen);
    const badgeCount = countAdvancedConditions();
    els.filterBadge.textContent = String(badgeCount);
    els.filterBadge.classList.toggle('hidden', badgeCount === 0 || !canFilter);
    els.filterPanel.classList.toggle('hidden', !state.filterPanelOpen || !canFilter);

    // 批量管理入口
    const showBatchManage = state.view.type !== 'calendar' && !state.batchMode;
    els.batchManageBtn.classList.toggle('hidden', !showBatchManage);
    els.batchManageBtn.disabled = !state.loaded || state.tasks.length === 0;
    els.batchManageBtn.classList.toggle('hidden', !showBatchManage || state.tasks.length === 0);

    // 快速添加
    const showQuickAdd = state.view.type !== 'calendar' && !state.batchMode;
    els.quickAddWrap.classList.toggle('hidden', !showQuickAdd);

    // 筛选面板控件
    if (canFilter) {
      ensureFilterProjectsRendered();
      const a = f.advanced;
      for (const input of els.filterProjects.querySelectorAll('input[type="checkbox"]')) {
        input.checked = a.projectIds.includes(Number(input.value));
      }
      for (const input of els.filterPriorities.querySelectorAll('input[type="checkbox"]')) {
        input.checked = a.priorities.includes(input.value);
      }
      if (els.dueFilterType.value !== a.dueType) els.dueFilterType.value = a.dueType;
      els.dueCustomRange.classList.toggle('hidden', a.dueType !== 'custom');
      if (els.dueFilterFrom.value !== a.dueFrom) els.dueFilterFrom.value = a.dueFrom;
      if (els.dueFilterTo.value !== a.dueTo) els.dueFilterTo.value = a.dueTo;
      const def = currentFiltersDefinition();
      const nonDefault = definitionHasNonDefault(def) || Boolean(f.q.trim());
      els.saveViewBtn.disabled = !nonDefault || state.view.type === 'saved';
      els.saveViewBtn.title =
        state.view.type === 'saved' ? '当前已在自定义视图中，可使用「更新视图」' : nonDefault ? '' : '请先设置至少一个筛选条件';
    }

    renderFilterChips();
    ensureBatchControlsRendered();
    renderBatchBar();
  }

  // ==================== 渲染：任务列表 ====================

  function getEmptyContent() {
    const project = currentProject();
    const { status, priority, q } = state.filters;
    const total = state.stats.total;
    const viewType = state.view.type;

    if (q.trim()) {
      return {
        title: '没有找到匹配的任务',
        text: '换个关键词试试，或清除筛选条件查看全部任务。',
        action: 'clear-filters',
        actionText: '清除筛选',
      };
    }
    if (viewType === 'today') {
      return {
        title: '今天没有待办',
        text: '享受当下，或规划一下未来。',
        action: 'new-task',
        actionText: '新建任务',
      };
    }
    if (viewType === 'upcoming') {
      return {
        title: '未来 7 天没有到期任务',
        text: '可以先创建一条有截止日期的任务，提前安排节奏。',
        action: 'new-task',
        actionText: '新建任务',
      };
    }
    if (viewType === 'overdue') {
      return {
        title: '没有逾期任务',
        text: '节奏很好，继续保持。',
        action: 'none',
        secondaryAction: 'go-all',
        secondaryActionText: '查看所有任务',
      };
    }
    if (viewType === 'saved') {
      return {
        title: '当前视图没有符合条件的任务',
        text: '可以调整筛选、还原视图，或新建一条任务。',
        action: 'clear-advanced',
        actionText: '清除筛选',
        secondaryAction: state.filters.savedModified ? 'restore-view' : 'open-filters',
        secondaryActionText: state.filters.savedModified ? '还原视图' : '编辑视图',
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
    if (state.view.type === 'all' && hasAdvancedConditions()) {
      return {
        title: '没有符合条件的任务',
        text: '当前视图下没有符合筛选条件的任务，试试调整筛选条件。',
        action: 'clear-filters',
        actionText: '清除筛选',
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
      text: project ? `项目「${project.name}」里还没有任务，创建第一个吧。` : '创建一个任务，开始高效的一天吧。',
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
    const selected = state.selectedTaskIds.has(task.id);
    const li = document.createElement('li');
    li.className = `task-item priority-${task.priority}${task.completed ? ' done' : ''}${selected ? ' selected' : ''}${state.batchMode ? ' batch-mode' : ''}${state.highlightTaskId === task.id ? ' is-new' : ''}`;
    li.dataset.taskId = String(task.id);

    if (state.batchMode) {
      const selectLabel = document.createElement('label');
      selectLabel.className = 'task-select';
      const selectBox = document.createElement('input');
      selectBox.type = 'checkbox';
      selectBox.className = 'select-task';
      selectBox.checked = selected;
      selectBox.setAttribute('aria-label', `选择任务：${task.title}`);
      selectLabel.append(selectBox);
      li.append(selectLabel);
    }

    // 完成复选框
    const checkLabel = document.createElement('label');
    checkLabel.className = 'task-check';
    checkLabel.title = task.completed ? '标记为未完成' : '标记为已完成';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', task.completed ? `标记「${task.title}」为未完成` : `标记「${task.title}」为已完成`);
    const checkmark = document.createElement('span');
    checkmark.className = 'checkmark';
    checkmark.innerHTML = ICONS.check;
    checkLabel.append(checkbox, checkmark);

    // 主体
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
      const dueText = document.createElement('span');
      dueText.textContent = due.label;
      dueBadge.append(dueText);
      meta.append(dueBadge);
    }

    if (task.recurrence) {
      const repeatBadge = document.createElement('span');
      repeatBadge.className = 'badge task-repeat-badge';
      repeatBadge.title = `重复规则：${recurrenceSummary(task.recurrence)}`;
      const icon = document.createElement('span');
      icon.innerHTML = ICONS.repeat;
      const text = document.createElement('span');
      text.textContent = recurrenceSummary(task.recurrence);
      repeatBadge.append(icon, text);
      meta.append(repeatBadge);
    }

    if (task.reminderOffset !== null && task.reminderOffset !== undefined) {
      const reminderBadge = document.createElement('span');
      reminderBadge.className = 'badge task-reminder-badge';
      reminderBadge.title = `提醒：${reminderOffsetLabel(task.reminderOffset)}`;
      const icon = document.createElement('span');
      icon.innerHTML = ICONS.bell;
      const text = document.createElement('span');
      text.textContent = '提醒';
      reminderBadge.append(icon, text);
      meta.append(reminderBadge);
    }

    const subtasks = task.subtasks || [];
    const doneSubtasks = subtasks.filter((st) => st.completed).length;
    const expanded = state.expandedSubtasks.has(task.id);
    if (subtasks.length > 0) {
      const checklistBtn = document.createElement('button');
      checklistBtn.type = 'button';
      checklistBtn.className = `badge task-checklist-btn${doneSubtasks === subtasks.length ? ' all-done' : ''}`;
      checklistBtn.setAttribute('aria-expanded', String(expanded));
      checklistBtn.setAttribute('aria-label', `${expanded ? '收起' : '展开'}检查清单：${task.title}`);
      const icon = document.createElement('span');
      icon.innerHTML = ICONS.checklist;
      const text = document.createElement('span');
      text.textContent = `清单 ${doneSubtasks}/${subtasks.length}`;
      checklistBtn.append(icon, text);
      meta.append(checklistBtn);
    }

    body.append(meta);

    if (expanded && subtasks.length > 0) {
      const panel = document.createElement('ul');
      panel.className = 'subtask-panel';
      for (const st of subtasks) {
        const row = document.createElement('li');
        const label = document.createElement('label');
        label.className = `subtask-row${st.completed ? ' done' : ''}`;
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.className = 'subtask-inline-check';
        input.checked = Boolean(st.completed);
        input.dataset.subtaskId = String(st.id);
        input.setAttribute('aria-label', `切换子任务：${st.title}`);
        const text = document.createElement('span');
        text.textContent = st.title;
        label.append(input, text);
        row.append(label);
        panel.append(row);
      }
      body.append(panel);
    }

    li.append(checkLabel, body);

    if (!state.batchMode) {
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
      li.append(actions);
    }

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
      els.emptyAction.textContent = content.actionText || '新建任务';
      const hasSecondary = Boolean(content.secondaryAction);
      els.emptyActionSecondary.classList.toggle('hidden', !hasSecondary);
      els.emptyActionSecondary.dataset.action = content.secondaryAction || 'none';
      els.emptyActionSecondary.textContent = content.secondaryActionText || '查看全部任务';
    }
    els.taskPanel.classList.remove('hidden');
  }

  function render() {
    renderSidebar();
    renderHeader();
    renderStats();
    renderFilters();

    if (state.view.type === 'calendar') {
      els.statsGrid.classList.add('hidden');
      els.taskPanel.classList.add('hidden');
      els.calendarPanel.classList.remove('hidden');
      els.quickAddWrap.classList.add('hidden');
      els.batchBar.classList.add('hidden');
      els.viewModBar.classList.add('hidden');
      renderCalendar();
    } else {
      els.statsGrid.classList.remove('hidden');
      els.calendarPanel.classList.add('hidden');
      renderTasks();
    }
    renderReminders();
  }

  // ==================== 视图导航 ====================

  function selectAllTasks() {
    setView({ type: 'all', id: null });
    resetAllFiltersForNavigation();
    clearSavedViewURL();
    closeSidebar();
    refreshData();
  }

  function selectProject(projectId, { keepSidebar = false } = {}) {
    if (state.view.type === 'project' && state.view.id === projectId) return;
    setView({ type: 'project', id: projectId });
    resetAllFiltersForNavigation();
    state.filters.projectId = projectId;
    clearSavedViewURL();
    if (!keepSidebar) closeSidebar();
    refreshData();
  }

  function selectDateView(type) {
    setView({ type, id: null });
    resetAllFiltersForNavigation();
    state.filters.sort = 'due_asc';
    clearSavedViewURL();
    closeSidebar();
    refreshData();
  }

  function selectSavedView(id, { fromHistory = false } = {}) {
    const saved = state.savedViews.find((v) => v.id === id);
    if (!saved) return;
    applySavedViewToState(saved);
    if (!fromHistory) setSavedViewURL(id);
    closeSidebar();
    refreshData();
  }

  function selectCalendarView() {
    setView({ type: 'calendar', id: null });
    resetAllFiltersForNavigation();
    state.calendar.month = `${todayString().slice(0, 7)}-01`;
    state.calendar.projectId = 'all';
    state.calendar.showCompleted = false;
    state.calendarTasks = [];
    state.calendarUnscheduled = [];
    state.loaded = false;
    state.loadError = null;
    clearSavedViewURL();
    closeSidebar();
    render();
    refreshData();
  }

  // ==================== 任务对话框 ====================

  function populateProjectSelect(selectEl, selectedId) {
    selectEl.textContent = '';
    for (const project of state.projects) {
      const option = document.createElement('option');
      option.value = String(project.id);
      option.textContent = project.name;
      selectEl.append(option);
    }
    if (selectedId !== null && selectedId !== undefined && state.projects.some((p) => p.id === selectedId)) {
      selectEl.value = String(selectedId);
    }
  }

  function updateTitleCounter() {
    els.titleCounter.textContent = `${els.taskTitle.value.length}/100`;
  }

  function clearTaskError() {
    els.taskFormError.classList.add('hidden');
    els.taskFormError.textContent = '';
    els.taskTitle.removeAttribute('aria-invalid');
    els.taskReminderCustom.removeAttribute('aria-invalid');
    els.repeatMonthDay.removeAttribute('aria-invalid');
  }

  function showTaskError(message, field) {
    clearTaskError();
    els.taskFormError.textContent = message;
    els.taskFormError.classList.remove('hidden');
    const focusMap = {
      title: els.taskTitle,
      project: els.taskProject,
      dueDate: els.taskDueDate,
      reminderCustom: els.taskReminderCustom,
      monthlyDay: els.repeatMonthDay,
      subtasks: els.taskSubtaskInput,
      recurrence: els.taskRepeatEnd,
    };
    if (field === 'title') els.taskTitle.setAttribute('aria-invalid', 'true');
    if (field === 'reminderCustom') els.taskReminderCustom.setAttribute('aria-invalid', 'true');
    if (field === 'monthlyDay') els.repeatMonthDay.setAttribute('aria-invalid', 'true');
    const target = focusMap[field];
    if (target && typeof target.focus === 'function') target.focus();
  }

  function setTaskSaving(saving) {
    els.taskSubmitBtn.disabled = saving;
    els.taskCancelBtn.disabled = saving;
    els.taskDialogClose.disabled = saving;
    els.taskSubmitBtn.textContent = saving ? '保存中…' : state.editingTaskId ? '保存修改' : '创建任务';
  }

  function updateSubtaskCounter() {
    els.subtaskCounter.textContent = `${state.dialogSubtasks.length}/30`;
  }

  function renderDialogSubtasks() {
    els.taskSubtasksList.textContent = '';
    updateSubtaskCounter();
    if (state.dialogSubtasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'subtask-empty';
      empty.textContent = '还没有子任务。可以添加检查清单，把多步骤任务拆开跟进。';
      els.taskSubtasksList.append(empty);
      return;
    }
    for (const item of state.dialogSubtasks) {
      const li = document.createElement('li');
      li.className = `subtask-edit-row${item.completed ? ' done' : ''}`;
      li.dataset.subKey = String(item.key);

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'dialog-subtask-check';
      checkbox.checked = Boolean(item.completed);
      checkbox.dataset.subKey = String(item.key);
      checkbox.setAttribute('aria-label', `清单项完成状态：${item.title || '未命名清单项'}`);

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'dialog-subtask-title';
      input.maxLength = 100;
      input.value = item.title;
      input.placeholder = '子任务标题';
      input.dataset.subKey = String(item.key);
      input.setAttribute('aria-label', `清单项标题：${item.title || '未命名清单项'}`);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn tiny danger delete-dialog-subtask';
      del.dataset.subKey = String(item.key);
      del.setAttribute('aria-label', `删除子任务：${item.title || '未命名子任务'}`);
      del.title = '删除子任务';
      del.innerHTML = ICONS.trash;

      li.append(checkbox, input, del);
      els.taskSubtasksList.append(li);
    }
  }

  function addDialogSubtask() {
    const title = els.taskSubtaskInput.value.trim();
    if (!title) {
      showTaskError('子任务标题不能为空', 'subtasks');
      return;
    }
    if (title.length > 100) {
      showTaskError('子任务标题不能超过 100 个字符', 'subtasks');
      return;
    }
    if (state.dialogSubtasks.length >= 30) {
      showTaskError('每个任务最多 30 个子任务', 'subtasks');
      return;
    }
    state.dialogSubtasks.push({ key: state.nextSubtaskKey++, id: null, title, completed: false });
    els.taskSubtaskInput.value = '';
    clearTaskError();
    renderDialogSubtasks();
    els.taskSubtaskInput.focus();
  }

  function updateRepeatUi({ initial = false } = {}) {
    const type = els.taskRepeatType.value;
    els.repeatDetails.classList.toggle('hidden', type === 'none');
    els.repeatWeekdaysField.classList.toggle('hidden', type !== 'weekly');
    els.repeatMonthDayField.classList.toggle('hidden', type !== 'monthly');

    if (type === 'weekly' && !initial) {
      const checked = els.repeatWeekdays.querySelectorAll('input:checked');
      if (checked.length === 0) {
        const baseDate = els.taskDueDate.value || todayString();
        const weekday = isoWeekday(baseDate);
        const target = els.repeatWeekdays.querySelector(`input[value="${weekday}"]`);
        if (target) target.checked = true;
      }
    }
    if (type === 'monthly') {
      els.repeatMonthDay.disabled = els.repeatLastDay.checked;
    }
  }

  function updateReminderUi() {
    const value = els.taskReminder.value;
    els.reminderCustomField.classList.toggle('hidden', value !== 'custom');
    const hint = els.taskReminderHint;
    if (value === 'none') {
      hint.classList.add('hidden');
      hint.textContent = '';
      return;
    }
    const dueDate = els.taskDueDate.value;
    if (!dueDate) {
      hint.textContent = '请先设置截止日期，否则无法保存提醒。';
      hint.classList.remove('hidden');
      return;
    }
    let offset;
    if (value === 'custom') {
      offset = Number(els.taskReminderCustom.value);
      if (!Number.isInteger(offset) || offset < 1 || offset > 10080) {
        hint.textContent = '请输入 1–10080 的提前分钟数。';
        hint.classList.remove('hidden');
        return;
      }
    } else {
      offset = Number(value);
    }
    const scheduled = computeReminderTimeLocal(dueDate, els.taskDueTime.value || null, offset);
    if (scheduled <= nowLocalString()) {
      hint.textContent = '提醒时间已过，不会提醒。可调整截止时间或提前量。';
    } else {
      hint.textContent = `将在 ${formatLocalDateTime(scheduled)} 提醒（全天任务以 09:00 为基准）。`;
    }
    hint.classList.remove('hidden');
  }

  function setReminderSelectFromTask(task) {
    if (!task || task.reminderOffset === null || task.reminderOffset === undefined) {
      els.taskReminder.value = 'none';
      els.taskReminderCustom.value = '';
      return;
    }
    const offset = Number(task.reminderOffset);
    if ([0, 10, 30, 60, 1440].includes(offset)) {
      els.taskReminder.value = String(offset);
      els.taskReminderCustom.value = '';
    } else {
      els.taskReminder.value = 'custom';
      els.taskReminderCustom.value = String(offset);
    }
  }

  function openTaskDialog(task = null, options = {}) {
    if (state.projects.length === 0) {
      showToast('请先创建一个项目', 'error');
      return;
    }
    const template = options.template || null;
    state.editingTaskId = task ? task.id : null;
    els.taskDialogEyebrow.textContent = task ? '更新任务' : '快速记录';
    els.taskDialogTitle.textContent = task ? '编辑任务' : '新建任务';
    clearTaskError();

    els.taskTitle.value = task ? task.title : template ? template.title : '';
    els.taskNotes.value = task ? task.notes : template ? template.notes : '';
    els.taskPriority.value = task ? task.priority : template ? template.priority : 'medium';
    const dueDateValue = task ? task.dueDate || '' : options.dueDate || '';
    els.taskDueDate.value = dueDateValue;
    els.taskDueTime.value = task ? task.dueTime || '' : '';
    els.taskDueTime.disabled = !dueDateValue;

    const preferredProject = task
      ? task.projectId
      : options.projectId ?? template?.projectId ?? makeProjectDefaultId() ?? state.projects[0].id;
    populateProjectSelect(els.taskProject, preferredProject);

    if (task) {
      state.dialogSubtasks = (task.subtasks || []).map((st) => ({
        key: state.nextSubtaskKey++,
        id: st.id,
        title: st.title,
        completed: Boolean(st.completed),
      }));
    } else if (template) {
      state.dialogSubtasks = (template.subtasks || []).map((st) => ({
        key: state.nextSubtaskKey++,
        id: null,
        title: st.title,
        completed: false,
      }));
    } else {
      state.dialogSubtasks = [];
    }
    renderDialogSubtasks();
    els.taskSubtaskInput.value = '';

    setReminderSelectFromTask(task);
    els.taskReminderCustom.removeAttribute('aria-invalid');

    // 重复规则
    const rec = task ? task.recurrence : null;
    els.taskRepeatType.value = rec ? rec.type : 'none';
    for (const input of els.repeatWeekdays.querySelectorAll('input[type="checkbox"]')) input.checked = false;
    els.repeatLastDay.checked = false;
    els.repeatMonthDay.value = '1';
    els.taskRepeatEnd.value = '';
    if (rec) {
      if (rec.type === 'weekly') {
        for (const day of rec.weekdays || []) {
          const input = els.repeatWeekdays.querySelector(`input[value="${day}"]`);
          if (input) input.checked = true;
        }
      } else if (rec.type === 'monthly') {
        els.repeatLastDay.checked = Boolean(rec.lastDay);
        els.repeatMonthDay.value = String(rec.day || 1);
      }
      els.taskRepeatEnd.value = rec.endDate || '';
    }
    updateRepeatUi({ initial: true });
    updateReminderUi();

    updateTitleCounter();
    setTaskSaving(false);
    els.taskDialog.showModal();
    els.taskTitle.focus();
  }

  function closeTaskDialog() {
    if (els.taskDialog.open) els.taskDialog.close();
  }

  function collectReminderOffset() {
    const value = els.taskReminder.value;
    if (value === 'none') return { value: null };
    if (value === 'custom') {
      const offset = Number(els.taskReminderCustom.value);
      if (!Number.isInteger(offset) || offset < 1 || offset > 10080) {
        return { error: '自定义提醒需为 1–10080 分钟' };
      }
      return { value: offset };
    }
    return { value: Number(value) };
  }

  function collectRecurrence() {
    const type = els.taskRepeatType.value;
    if (type === 'none') return { value: null };
    const endDate = els.taskRepeatEnd.value || null;
    if (type === 'daily') return { value: { type: 'daily', endDate } };
    if (type === 'weekly') {
      const weekdays = Array.from(els.repeatWeekdays.querySelectorAll('input:checked')).map((input) => Number(input.value));
      if (weekdays.length === 0) return { error: '请至少选择一天作为重复日', field: 'weekly' };
      return { value: { type: 'weekly', weekdays: weekdays.sort((a, b) => a - b), endDate } };
    }
    if (els.repeatLastDay.checked) return { value: { type: 'monthly', lastDay: true, day: null, endDate } };
    const day = Number(els.repeatMonthDay.value);
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      return { error: '每月日期需为 1–31 号', field: 'monthlyDay' };
    }
    return { value: { type: 'monthly', lastDay: false, day, endDate } };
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
    const dueDate = els.taskDueDate.value || null;
    const dueTime = dueDate ? els.taskDueTime.value || null : null;
    const reminderResult = collectReminderOffset();
    if (reminderResult.error) {
      showTaskError(reminderResult.error, 'reminderCustom');
      return;
    }
    const reminderOffset = reminderResult.value;
    if (reminderOffset !== null && !dueDate) {
      showTaskError('请先设置截止日期', 'dueDate');
      return;
    }
    const recurrenceResult = collectRecurrence();
    if (recurrenceResult.error) {
      showTaskError(recurrenceResult.error, recurrenceResult.field || 'recurrence');
      return;
    }
    const recurrence = recurrenceResult.value;
    if (recurrence && !dueDate) {
      showTaskError('重复任务必须设置截止日期', 'dueDate');
      return;
    }
    if (recurrence && recurrence.endDate && recurrence.endDate < dueDate) {
      showTaskError('重复结束日期不能早于截止日期', 'recurrence');
      return;
    }

    // 子任务校验
    for (const item of state.dialogSubtasks) {
      const stTitle = item.title.trim();
      if (!stTitle) {
        showTaskError('子任务标题不能为空', 'subtasks');
        return;
      }
      if (stTitle.length > 100) {
        showTaskError('子任务标题不能超过 100 个字符', 'subtasks');
        return;
      }
    }
    const subtasks = state.dialogSubtasks.map((item) => ({
      ...(item.id ? { id: item.id } : {}),
      title: item.title.trim(),
      completed: Boolean(item.completed),
    }));

    const payload = {
      title,
      notes: els.taskNotes.value.trim(),
      projectId,
      priority: els.taskPriority.value,
      dueDate,
      dueTime,
      recurrence,
      reminderOffset,
      subtasks,
      nowLocal: nowLocalString(),
    };
    const editingId = state.editingTaskId;
    clearTaskError();
    setTaskSaving(true);

    try {
      if (editingId) {
        await api(`/tasks/${editingId}`, { method: 'PATCH', body: payload });
        closeTaskDialog();
        await refreshData();
        showToast('任务已更新');
      } else {
        const data = await api('/tasks', { method: 'POST', body: payload });
        closeTaskDialog();
        const switchedProjectName = ensureNewTaskVisible(data.task);
        await refreshData();
        highlightCreatedTask(data.task.id);
        showToast('任务已创建');
        if (switchedProjectName) showToast(`已切换到项目「${switchedProjectName}」以显示新任务`);
      }
    } catch (err) {
      let field = null;
      if (err instanceof ApiError && err.fields) {
        if (err.fields.title) field = 'title';
        else if (err.fields.projectId) field = 'project';
        else if (err.fields.dueDate) field = 'dueDate';
        else if (err.fields.reminderOffset) field = 'reminderCustom';
        else if (err.fields.recurrence) field = 'recurrence';
        else if (err.fields.subtasks) field = 'subtasks';
      }
      showTaskError(err.message || '保存失败，请稍后重试', field);
    } finally {
      setTaskSaving(false);
    }
  }

  function highlightCreatedTask(taskId) {
    state.highlightTaskId = taskId;
    if (highlightTimer) window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(() => {
      state.highlightTaskId = null;
      if (state.view.type !== 'calendar') renderTasks();
    }, 2200);
  }

  function resetTransientForNewTask() {
    resetListFilters();
    state.filters.advanced = defaultAdvanced();
    state.filterPanelOpen = false;
  }

  function switchToTaskProjectForVisibility(projectId) {
    const project = state.projects.find((p) => p.id === projectId);
    setView({ type: 'project', id: projectId });
    state.filters.projectId = projectId;
    clearSavedViewURL();
    resetTransientForNewTask();
    state.filters.savedModified = false;
    state.openViewMenuId = null;
    state.batchMode = false;
    state.selectedTaskIds.clear();
    return project ? project.name : '';
  }

  function ensureNewTaskVisible(task) {
    const viewType = state.view.type;
    if (viewType === 'calendar') return '';
    if (viewType === 'all') {
      resetTransientForNewTask();
      return '';
    }
    if (viewType === 'project') {
      resetTransientForNewTask();
      if (task.projectId !== state.view.id) return switchToTaskProjectForVisibility(task.projectId);
      return '';
    }
    if (['today', 'upcoming', 'overdue'].includes(viewType)) {
      resetTransientForNewTask();
      if (taskMatchesDateScope(task, viewType)) return '';
      return switchToTaskProjectForVisibility(task.projectId);
    }
    if (viewType === 'saved') {
      return switchToTaskProjectForVisibility(task.projectId);
    }
    return '';
  }

  async function submitQuickAdd(event) {
    event.preventDefault();
    if (els.quickAddSubmitBtn.disabled) return;
    if (quickAddComposing) return;
    const raw = els.quickAddInput.value;
    if (!raw.trim()) return;
    const parsed = parseQuickAdd(raw, makeProjectDefaultId());
    if (!parsed.valid) {
      els.quickAddInput.setAttribute('aria-invalid', 'true');
      renderQuickAddPreview();
      els.quickAddInput.focus();
      return;
    }
    els.quickAddInput.removeAttribute('aria-invalid');
    els.quickAddSubmitBtn.disabled = true;
    try {
      const data = await api('/tasks', {
        method: 'POST',
        body: {
          title: parsed.title,
          notes: '',
          projectId: parsed.fields.projectId,
          priority: parsed.fields.priority,
          dueDate: parsed.fields.dueDate,
          dueTime: parsed.fields.dueTime,
          reminderOffset: parsed.fields.reminderOffset,
          nowLocal: nowLocalString(),
        },
      });
      els.quickAddInput.value = '';
      els.quickAddPreview.classList.add('hidden');
      els.quickAddPreview.textContent = '';
      const switchedProjectName = ensureNewTaskVisible(data.task);
      await refreshData();
      highlightCreatedTask(data.task.id);
      if (els.quickAddWrap.classList.contains('hidden') === false) els.quickAddInput.focus();
      showToast(`已添加：${truncateText(data.task.title, 20)}`, 'success', {
        onUndo: async () => {
          await api(`/tasks/${data.task.id}`, { method: 'DELETE' });
          return true;
        },
      });
      if (switchedProjectName) showToast(`已切换到项目「${switchedProjectName}」以显示新任务`);
    } catch (err) {
      showToast(err.message || '添加任务失败，请稍后重试', 'error');
      els.quickAddInput.focus();
    } finally {
      els.quickAddSubmitBtn.disabled = false;
    }
  }

  // ==================== 任务操作 ====================

  async function handleToggleTask(task, checkbox) {
    const nextCompleted = !task.completed;
    if (nextCompleted) {
      const unfinished = (task.subtasks || []).filter((st) => !st.completed).length;
      if (unfinished > 0) {
        const ok = await askConfirm({
          title: '完成任务',
          message: `还有 ${unfinished} 个子任务未完成，完成父任务将同时勾选全部子任务。`,
          confirmText: '全部完成',
        });
        if (!ok) {
          checkbox.checked = task.completed;
          return;
        }
      }
    }
    checkbox.disabled = true;
    try {
      const result = await api(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: {
          completed: nextCompleted,
          completedDate: todayString(),
          nowLocal: nowLocalString(),
        },
      });
      await refreshData();
      if (nextCompleted && result.nextTask) {
        showToast(`任务已完成，下次：${formatMonthDay(result.nextTask.dueDate)}`);
      } else if (nextCompleted && task.recurrence) {
        showToast('任务已完成，重复已结束');
      } else if (!nextCompleted && result.rolledBackTaskIds && result.rolledBackTaskIds.length > 0) {
        showToast('已取消完成，下一次任务已回滚');
      } else {
        showToast(nextCompleted ? '任务已完成' : '已标记为未完成');
      }
    } catch (err) {
      checkbox.disabled = false;
      checkbox.checked = task.completed;
      showToast(err.message || '更新任务失败', 'error');
      await refreshData();
    }
  }

  function toggleExpandedSubtasks(taskId) {
    if (state.expandedSubtasks.has(taskId)) state.expandedSubtasks.delete(taskId);
    else state.expandedSubtasks.add(taskId);
    renderTasks();
  }

  async function handleInlineSubtaskToggle(task, subtaskId, checkbox) {
    const nextCompleted = checkbox.checked;
    const subtasks = (task.subtasks || []).map((st) => ({
      id: st.id,
      title: st.title,
      completed: st.id === subtaskId ? nextCompleted : st.completed,
    }));
    checkbox.disabled = true;
    try {
      await api(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: { subtasks, nowLocal: nowLocalString() },
      });
      await refreshData();
    } catch (err) {
      checkbox.checked = !nextCompleted;
      checkbox.disabled = false;
      showToast(err.message || '更新子任务失败', 'error');
      await refreshData();
    }
  }

  async function deleteTaskWithUndo(task, successMessage = '任务已删除') {
    try {
      const { response } = await apiRequest(`/tasks/${task.id}`, { method: 'DELETE' });
      const token = response.headers.get('X-Undo-Token');
      await refreshData();
      showToast(successMessage, 'success', { undoToken: token });
    } catch (err) {
      showToast(err.message || '删除任务失败', 'error');
      await refreshData();
    }
  }

  async function handleSkipRecurringTask(task) {
    try {
      const data = await api(`/tasks/${task.id}/skip`, {
        method: 'POST',
        body: { today: todayString(), nowLocal: nowLocalString() },
      });
      await refreshData();
      if (data.task && data.task.dueDate) {
        showToast(`已跳过本次，下次：${formatMonthDay(data.task.dueDate)}`);
      } else {
        showToast('已跳过本次，重复已结束');
      }
    } catch (err) {
      showToast(err.message || '跳过本次失败', 'error');
      await refreshData();
    }
  }

  async function handleDeleteTask(task) {
    if (task.recurrence && !task.completed) {
      const choice = await askRepeatDelete(task);
      if (choice === 'cancel' || !choice) return;
      if (choice === 'skip') {
        await handleSkipRecurringTask(task);
        return;
      }
      await deleteTaskWithUndo(task);
      return;
    }
    await deleteTaskWithUndo(task);
  }

  async function handleClearCompleted() {
    const completed = state.stats.completed;
    if (completed === 0) return;
    const project = currentProject();
    const scope = project ? `项目「${project.name}」中` : '所有项目中';
    const ok = await askConfirm({
      title: '清除已完成任务',
      message: `将删除${scope}的 ${completed} 个已完成任务，5 秒内可撤销。`,
      confirmText: '确认清除',
    });
    if (!ok) return;
    try {
      const body = project ? { projectId: project.id } : {};
      const { data, response } = await apiRequest('/tasks/clear-completed', { method: 'POST', body });
      const token = response.headers.get('X-Undo-Token');
      await refreshData();
      showToast(`已清除 ${data.deleted} 个已完成任务`, 'success', { undoToken: token });
    } catch (err) {
      showToast(err.message || '清除失败，请稍后重试', 'error');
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
    const target = inputs.find((input) => input.value.toLowerCase() === String(color || '').toLowerCase()) || inputs[0];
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
    els.projectSubmitBtn.textContent = saving ? '保存中…' : state.editingProjectId ? '保存修改' : '创建项目';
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
        await Promise.all([refreshData(), loadTemplates()]);
        showToast('项目已更新');
      } else {
        const data = await api('/projects', { method: 'POST', body: { name, color } });
        closeProjectDialog();
        setView({ type: 'project', id: data.project.id });
        resetAllFiltersForNavigation();
        state.filters.projectId = data.project.id;
        clearSavedViewURL();
        await Promise.all([refreshData(), loadTemplates()]);
        showToast('项目已创建');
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
    const templateCount = state.templates.filter((t) => t.projectId === project.id).length;
    const templateNote = templateCount > 0 ? `有 ${templateCount} 个模板使用该项目，删除后将自动改为剩余项目中的第一个。` : '';
    const ok = await askConfirm({
      title: '删除项目',
      message:
        (taskCount > 0
          ? `删除项目「${project.name}」会同时永久删除其中的 ${taskCount} 个任务，此操作无法撤销。`
          : `确定要删除项目「${project.name}」吗？此操作无法撤销。`) + templateNote,
      confirmText: '删除项目',
    });
    if (!ok) return;
    try {
      await api(`/projects/${project.id}?force=true`, { method: 'DELETE' });
      if (state.view.type === 'project' && state.view.id === project.id) {
        setView({ type: 'all', id: null });
        resetAllFiltersForNavigation();
        clearSavedViewURL();
        await Promise.all([refreshData(), loadTemplates()]);
      } else {
        await Promise.all([refreshData(), loadTemplates()]);
      }
      showToast(taskCount > 0 ? `项目及 ${taskCount} 个任务已删除` : '项目已删除');
    } catch (err) {
      showToast(err.message || '删除项目失败', 'error');
      await refreshData();
    }
  }

  // ==================== 自定义筛选视图：保存 / 重命名 / 更新 / 删除 ====================

  function showViewNameError(message) {
    els.viewNameError.textContent = message;
    els.viewNameError.classList.remove('hidden');
    els.viewNameInput.setAttribute('aria-invalid', 'true');
    els.viewNameInput.focus();
  }

  function clearViewNameError() {
    els.viewNameError.classList.add('hidden');
    els.viewNameError.textContent = '';
    els.viewNameInput.removeAttribute('aria-invalid');
  }

  function updateViewNameCounter() {
    els.viewNameCounter.textContent = `${els.viewNameInput.value.length}/20`;
  }

  function openViewNameDialog(mode, saved = null) {
    state.viewDialogMode = mode;
    state.renamingViewId = saved ? saved.id : null;
    els.viewNameTitle.textContent = mode === 'rename' ? '重命名视图' : '保存为视图';
    els.viewNameSubmit.textContent = mode === 'rename' ? '保存名称' : '保存视图';
    els.viewNameInput.value = saved ? saved.name : '';
    updateViewNameCounter();
    clearViewNameError();
    els.viewNameDialog.showModal();
    els.viewNameInput.focus();
    els.viewNameInput.select();
  }

  function closeViewNameDialog() {
    if (els.viewNameDialog.open) els.viewNameDialog.close();
  }

  async function submitViewNameForm(event) {
    event.preventDefault();
    if (els.viewNameSubmit.disabled) return;
    const name = els.viewNameInput.value.trim();
    if (!name) {
      showViewNameError('请输入视图名称');
      return;
    }
    if (name.length > 20) {
      showViewNameError('视图名称不能超过 20 个字符');
      return;
    }
    clearViewNameError();
    els.viewNameSubmit.disabled = true;
    try {
      if (state.viewDialogMode === 'rename') {
        const id = state.renamingViewId;
        await api(`/views/${id}`, { method: 'PATCH', body: { name } });
        closeViewNameDialog();
        await Promise.all([loadViews(), refreshData()]);
        showToast('视图已重命名');
      } else {
        const definition = currentFiltersDefinition();
        if (!definitionHasNonDefault(definition)) {
          showViewNameError('请至少设置一个筛选或排序条件');
          return;
        }
        const data = await api('/views', { method: 'POST', body: { name, definition } });
        closeViewNameDialog();
        await loadViews();
        const saved = state.savedViews.find((v) => v.id === data.view.id) || data.view;
        applySavedViewToState(saved);
        setSavedViewURL(saved.id);
        await refreshData();
        showToast('视图已保存');
      }
    } catch (err) {
      showViewNameError(err.message || '保存视图失败，请稍后重试');
    } finally {
      els.viewNameSubmit.disabled = false;
    }
  }

  function restoreCurrentSavedView() {
    const saved = currentSavedView();
    if (!saved) return;
    applySavedViewToState(saved);
    refreshData();
  }

  async function updateCurrentViewFromFilters() {
    const saved = currentSavedView();
    if (!saved) return;
    const definition = currentFiltersDefinition();
    if (!definitionHasNonDefault(definition)) {
      showToast('请至少保留一个筛选或排序条件', 'error');
      return;
    }
    try {
      await api(`/views/${saved.id}`, { method: 'PATCH', body: { definition } });
      await loadViews();
      state.filters.savedModified = Boolean(state.filters.q.trim());
      await refreshData();
      showToast('视图已更新为当前筛选');
    } catch (err) {
      showToast(err.message || '更新视图失败', 'error');
    }
  }

  async function deleteSavedView(saved) {
    const ok = await askConfirm({
      title: '删除视图',
      message: `确定要删除视图「${saved.name}」吗？删除视图不会删除任何任务。`,
      confirmText: '删除视图',
    });
    if (!ok) return;
    try {
      await api(`/views/${saved.id}`, { method: 'DELETE' });
      await loadViews();
      state.openViewMenuId = null;
      if (state.view.type === 'saved' && state.view.id === saved.id) {
        setView({ type: 'all', id: null });
        resetAllFiltersForNavigation();
        clearSavedViewURL();
      }
      await refreshData();
      showToast('视图已删除');
    } catch (err) {
      showToast(err.message || '删除视图失败', 'error');
    }
  }

  function handleSaveViewFromPanel() {
    if (state.view.type === 'saved') {
      updateCurrentViewFromFilters();
      return;
    }
    const def = currentFiltersDefinition();
    if (!definitionHasNonDefault(def)) {
      showToast('请先设置至少一个筛选条件', 'error');
      return;
    }
    openViewNameDialog('create');
  }

  // ==================== 批量操作 ====================

  function enterBatchMode() {
    if (state.view.type === 'calendar' || state.tasks.length === 0) return;
    state.batchMode = true;
    state.selectedTaskIds.clear();
    state.openViewMenuId = null;
    els.batchMoveProject.value = '';
    els.batchPriority.value = '';
    els.batchDueDate.value = '';
    render();
  }

  function exitBatchMode() {
    if (!state.batchMode) return;
    state.batchMode = false;
    state.selectedTaskIds.clear();
    render();
  }

  function handleSelectTask(taskId, checked) {
    if (checked) state.selectedTaskIds.add(taskId);
    else state.selectedTaskIds.delete(taskId);
    const li = els.taskList.querySelector(`.task-item[data-task-id="${taskId}"]`);
    if (li) li.classList.toggle('selected', checked);
    renderBatchBar();
  }

  function handleBatchSelectAll() {
    const allSelected = state.tasks.length > 0 && state.selectedTaskIds.size === state.tasks.length;
    if (allSelected) state.selectedTaskIds.clear();
    else for (const task of state.tasks) state.selectedTaskIds.add(task.id);
    renderTasks();
    renderBatchBar();
  }

  async function runBatchAction(action, extra = {}) {
    if (state.batchWorking) return;
    const ids = Array.from(state.selectedTaskIds);
    if (ids.length === 0) return;

    if (action === 'complete') {
      let unfinished = 0;
      for (const task of state.tasks) {
        if (!ids.includes(task.id)) continue;
        unfinished += (task.subtasks || []).filter((st) => !st.completed).length;
      }
      if (unfinished > 0) {
        const ok = await askConfirm({
          title: '批量完成任务',
          message: `所选任务中还有 ${unfinished} 个子任务未完成，完成父任务将同时勾选全部子任务。`,
          confirmText: '全部完成',
        });
        if (!ok) return;
      }
    }

    state.batchWorking = true;
    renderBatchBar();
    try {
      const data = await api('/tasks/batch', {
        method: 'POST',
        body: {
          action,
          ids,
          ...extra,
          today: todayString(),
          nowLocal: nowLocalString(),
          completedDate: todayString(),
        },
      });
      state.batchWorking = false;
      state.batchMode = false;
      state.selectedTaskIds.clear();
      await refreshData();
      let message = data.message || '批量操作完成';
      if (action === 'complete' && data.generatedCount > 0) message += `，生成 ${data.generatedCount} 个下一期`;
      if (action === 'uncomplete' && data.rolledBackCount > 0) message += `，回滚 ${data.rolledBackCount} 个下一次任务`;
      showToast(message, 'success', { undoToken: data.undoToken });
    } catch (err) {
      state.batchWorking = false;
      els.batchMoveProject.value = '';
      els.batchPriority.value = '';
      showToast(err.message || '批量操作失败，请稍后重试', 'error');
      await refreshData();
    }
  }

  // ==================== 日历视图 ====================

  function addMonths(monthStr, delta) {
    const [y, m] = monthStr.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-01`;
  }

  function calendarGridRange(monthStr) {
    const currentMonth = `${todayString().slice(0, 7)}-01`;
    const safeMonth = /^\d{4}-\d{2}-01$/.test(monthStr || '') ? monthStr : currentMonth;
    const [y, m] = safeMonth.split('-').map(Number);
    const monthFirst = `${y}-${pad2(m)}-01`;
    const daysInMonth = new Date(y, m, 0).getDate();
    const monthLast = `${y}-${pad2(m)}-${pad2(daysInMonth)}`;
    const start = addDaysString(-(isoWeekday(monthFirst) - 1), monthFirst);
    const end = addDaysString(7 - isoWeekday(monthLast), monthLast);
    const days = [];
    for (let d = start; d <= end; d = addDaysString(1, d)) days.push(d);
    return {
      y,
      m,
      monthKey: `${y}-${pad2(m)}`,
      monthFirst,
      monthLast,
      daysInMonth,
      start,
      end,
      days,
    };
  }

  function dateLongLabel(date) {
    return `${formatMonthDay(date)} 周${WEEKDAY_NAMES[isoWeekday(date) - 1]}`;
  }

  function calendarTasksForDate(date) {
    return state.calendarTasks.filter(
      (task) => task.dueDate === date && (state.calendar.showCompleted || !task.completed)
    );
  }

  function ensureCalendarProjectOptions() {
    const sig = state.projects.map((p) => `${p.id}:${p.name}`).join('|');
    if (els.calProjectFilter.dataset.signature !== sig) {
      els.calProjectFilter.dataset.signature = sig;
      const current = els.calProjectFilter.value || state.calendar.projectId || 'all';
      els.calProjectFilter.textContent = '';
      const all = document.createElement('option');
      all.value = 'all';
      all.textContent = '全部项目';
      els.calProjectFilter.append(all);
      for (const p of state.projects) {
        const option = document.createElement('option');
        option.value = String(p.id);
        option.textContent = p.name;
        els.calProjectFilter.append(option);
      }
      els.calProjectFilter.value = current;
    }
    if (!state.projects.some((p) => String(p.id) === String(state.calendar.projectId)) && state.calendar.projectId !== 'all') {
      state.calendar.projectId = 'all';
    }
    if (els.calProjectFilter.value !== String(state.calendar.projectId)) {
      els.calProjectFilter.value = String(state.calendar.projectId);
    }
  }

  function buildCalendarChip(task) {
    const chip = document.createElement('button');
    chip.type = 'button';
    const canDrag = !task.completed && !task.recurrence;
    chip.className = `calendar-chip${isOverdueTask(task) ? ' overdue' : ''}${task.completed ? ' done' : ''}`;
    chip.dataset.taskId = String(task.id);
    chip.draggable = canDrag;
    chip.setAttribute('aria-label', `日历任务：${task.title}`);
    if (!canDrag) {
      chip.title = task.completed ? '已完成任务不可拖拽' : '重复任务请点击编辑修改日期';
    } else {
      chip.title = '点击编辑，拖拽改期';
    }
    const dot = document.createElement('span');
    dot.className = 'project-dot';
    dot.style.background = safeColor(task.project.color);
    const title = document.createElement('span');
    title.className = 'calendar-chip-title';
    title.textContent = task.title;
    chip.append(dot, title);
    if (task.dueTime) {
      const time = document.createElement('span');
      time.className = 'calendar-chip-time';
      time.textContent = task.dueTime;
      chip.append(time);
    }
    return chip;
  }

  function renderCalendar() {
    if (!state.loaded && !state.loadError) {
      els.calendarLoading.classList.remove('hidden');
    } else {
      els.calendarLoading.classList.add('hidden');
    }
    els.errorBanner.classList.toggle('hidden', !state.loadError);
    if (state.loadError) els.errorBannerText.textContent = state.loadError;

    const range = calendarGridRange(state.calendar.month);
    state.calendar.month = range.monthFirst;
    els.calTitle.textContent = `${range.y}年${range.m}月`;
    ensureCalendarProjectOptions();
    els.calShowCompleted.checked = Boolean(state.calendar.showCompleted);

    // 桌面端月视图
    els.calendarGridWrap.textContent = '';
    const grid = document.createElement('div');
    grid.className = 'calendar-grid';
    for (const name of WEEKDAY_NAMES) {
      const head = document.createElement('div');
      head.className = 'calendar-weekday';
      head.textContent = `周${name}`;
      grid.append(head);
    }
    const today = todayString();
    if (state.loaded || state.loadError) {
      for (const date of range.days) {
        const cell = document.createElement('div');
        const isOther = !date.startsWith(range.monthKey);
        cell.className = `calendar-cell${isOther ? ' other-month' : ''}${date === today ? ' today' : ''}`;
        cell.dataset.date = date;

        const cellHead = document.createElement('div');
        cellHead.className = 'calendar-cell-head';
        const dayNum = document.createElement('span');
        dayNum.className = 'calendar-daynum';
        dayNum.textContent = String(Number(date.slice(8, 10)));
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'calendar-cell-add';
        addBtn.dataset.date = date;
        addBtn.setAttribute('aria-label', `新建任务：${date}`);
        addBtn.title = '在这一天新建任务';
        addBtn.textContent = '+';
        cellHead.append(dayNum, addBtn);
        cell.append(cellHead);

        const chipList = document.createElement('div');
        chipList.className = 'calendar-chips';
        const dayTasks = calendarTasksForDate(date);
        for (const task of dayTasks.slice(0, 3)) chipList.append(buildCalendarChip(task));
        cell.append(chipList);

        if (dayTasks.length > 3) {
          const more = document.createElement('button');
          more.type = 'button';
          more.className = 'calendar-more';
          more.dataset.date = date;
          more.setAttribute('aria-label', `查看 ${date} 全部任务`);
          more.textContent = `+${dayTasks.length - 3} 更多`;
          cell.append(more);
        }
        grid.append(cell);
      }
    } else {
      for (let i = 0; i < 35; i += 1) {
        const cell = document.createElement('div');
        cell.className = 'calendar-cell other-month';
        grid.append(cell);
      }
    }
    els.calendarGridWrap.append(grid);

    // 移动端日程列表（CSS 在 ≤960px 时显示）
    els.calendarAgenda.textContent = '';
    if (state.loaded) {
      for (let day = 1; day <= range.daysInMonth; day += 1) {
        const date = `${range.y}-${pad2(range.m)}-${pad2(day)}`;
        const wrap = document.createElement('div');
        wrap.className = 'agenda-day';
        const head = document.createElement('div');
        head.className = `agenda-day-head${date === today ? ' today' : ''}`;
        const label = document.createElement('span');
        label.textContent = dateLongLabel(date);
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'agenda-day-add';
        add.dataset.date = date;
        add.setAttribute('aria-label', `新建任务：${date}`);
        add.textContent = '+ 新建';
        head.append(label, add);
        wrap.append(head);

        const body = document.createElement('div');
        body.className = 'agenda-tasks';
        const dayTasks = calendarTasksForDate(date);
        if (dayTasks.length === 0) {
          const empty = document.createElement('span');
          empty.className = 'agenda-empty';
          empty.textContent = '当天没有安排';
          body.append(empty);
        } else {
          for (const task of dayTasks) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `agenda-task${task.completed ? ' done' : ''}`;
            btn.dataset.taskId = String(task.id);
            const dot = document.createElement('span');
            dot.className = 'project-dot';
            dot.style.background = safeColor(task.project.color);
            const title = document.createElement('span');
            title.className = 'agenda-task-title';
            title.textContent = task.title;
            const meta = document.createElement('span');
            meta.textContent = task.dueTime || (task.completed ? '已完成' : '全天');
            btn.append(dot, title, meta);
            body.append(btn);
          }
        }
        wrap.append(body);
        els.calendarAgenda.append(wrap);
      }
    }

    // 未排期
    const unscheduled = state.calendarUnscheduled || [];
    els.unscheduledCount.textContent = String(unscheduled.length);
    els.unscheduledToggle.setAttribute('aria-expanded', String(state.calendar.expandedUnscheduled));
    els.unscheduledList.classList.toggle('hidden', !state.calendar.expandedUnscheduled);
    els.unscheduledList.textContent = '';
    if (unscheduled.length === 0) {
      const li = document.createElement('li');
      li.className = 'unscheduled-empty';
      li.textContent = '没有未排期的任务';
      els.unscheduledList.append(li);
    } else {
      for (const task of unscheduled) {
        const li = document.createElement('li');
        li.className = 'unscheduled-item';
        li.dataset.taskId = String(task.id);
        li.draggable = true;
        li.title = '拖到日期即可安排';
        const dot = document.createElement('span');
        dot.className = 'project-dot';
        dot.style.background = safeColor(task.project.color);
        const span = document.createElement('span');
        span.textContent = truncateText(task.title, 32);
        li.append(dot, span);
        els.unscheduledList.append(li);
      }
    }
  }

  function openNewTaskForDate(date) {
    openTaskDialog(null, {
      dueDate: date,
      projectId: state.calendar.projectId !== 'all' ? Number(state.calendar.projectId) : undefined,
    });
  }

  function findCalendarTask(taskId) {
    return (
      state.calendarTasks.find((t) => t.id === taskId) ||
      state.calendarUnscheduled.find((t) => t.id === taskId) ||
      null
    );
  }

  function openCalendarDayDialog(date) {
    const tasks = calendarTasksForDate(date);
    els.calendarDayTitle.textContent = dateLongLabel(date);
    els.calendarDayList.textContent = '';
    if (tasks.length === 0) {
      const li = document.createElement('li');
      li.className = 'template-picker-empty';
      li.textContent = '当天没有任务';
      els.calendarDayList.append(li);
    } else {
      for (const task of tasks) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'calendar-day-item';
        btn.dataset.taskId = String(task.id);
        const dot = document.createElement('span');
        dot.className = 'project-dot';
        dot.style.background = safeColor(task.project.color);
        const text = document.createElement('span');
        text.textContent = `${task.title}${task.dueTime ? ` · ${task.dueTime}` : ''}`;
        btn.append(dot, text);
        li.append(btn);
        els.calendarDayList.append(li);
      }
    }
    els.calendarDayDialog.showModal();
  }

  async function handleCalendarDrop(taskId, date) {
    const task = findCalendarTask(taskId);
    if (!task) return;
    if (task.completed || task.recurrence) return;
    if (task.dueDate === date) return;

    const wasUnscheduled = !state.calendarTasks.some((t) => t.id === taskId);
    if (wasUnscheduled) {
      state.calendarUnscheduled = state.calendarUnscheduled.filter((t) => t.id !== taskId);
      state.calendarTasks.push({ ...task, dueDate: date });
    } else {
      task.dueDate = date;
    }
    renderCalendar();

    try {
      const data = await api('/tasks/batch', {
        method: 'POST',
        body: {
          action: 'dueDate',
          ids: [taskId],
          dueDate: date,
          today: todayString(),
          nowLocal: nowLocalString(),
        },
      });
      await refreshData();
      showToast(`已改期到 ${formatMonthDay(date)}`, 'success', { undoToken: data.undoToken });
    } catch (err) {
      showToast(err.message || '改期失败，请稍后重试', 'error');
      await refreshData();
    }
  }

  function handleCalendarDragStart(event) {
    const el = event.target.closest('[data-task-id][draggable="true"]');
    if (!el) return;
    const id = Number(el.dataset.taskId);
    state.draggingTaskId = id;
    if (event.dataTransfer) {
      event.dataTransfer.setData('text/plain', String(id));
      event.dataTransfer.effectAllowed = 'move';
    }
    el.classList.add('dragging');
  }

  function clearCalendarDragClasses() {
    for (const el of document.querySelectorAll('.calendar-cell.drag-over')) el.classList.remove('drag-over');
    for (const el of document.querySelectorAll('.calendar-chip.dragging, .unscheduled-item.dragging')) el.classList.remove('dragging');
  }

  // ==================== 任务模板 ====================

  function renderTemplatePicker() {
    const query = els.templateSearch.value.trim().toLowerCase();
    const list = state.templates.filter((t) => !query || t.name.toLowerCase().includes(query));
    els.templatePickerList.textContent = '';
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'template-picker-empty';
      empty.textContent = query ? '没有找到匹配的模板，试试其他关键词。' : '还没有模板。点击左下角「管理模板」创建第一个模板。';
      els.templatePickerList.append(empty);
      return;
    }
    for (const template of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'template-picker-item';
      btn.dataset.templateId = String(template.id);
      btn.setAttribute('aria-label', `使用模板：${template.name}`);
      const name = document.createElement('strong');
      name.textContent = template.name;
      const meta = document.createElement('span');
      meta.className = 'template-item-meta';
      meta.textContent = `项目：${template.project?.name || '未分组'} · ${PRIORITY_LABELS[template.priority] || template.priority} · ${(template.subtasks || []).length} 项清单`;
      btn.append(name, meta);
      els.templatePickerList.append(btn);
    }
  }

  async function openTemplatePicker() {
    await loadTemplates();
    els.templateSearch.value = '';
    renderTemplatePicker();
    els.templatePickerDialog.showModal();
    els.templateSearch.focus();
  }

  async function applyTemplate(templateId) {
    const template = state.templates.find((t) => t.id === templateId);
    if (!template) return;
    if (els.templatePickerDialog.open) els.templatePickerDialog.close();
    openTaskDialog(null, { template, projectId: template.projectId, dueDate: '' });
    api(`/templates/${template.id}/touch`, { method: 'POST' })
      .then(() => loadTemplates())
      .catch(() => {});
  }

  function renderTemplateList() {
    els.templateList.textContent = '';
    if (state.templates.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'template-picker-empty';
      empty.textContent = '还没有模板。点击右上角「新建模板」，把固定流程保存下来。';
      els.templateList.append(empty);
      return;
    }
    for (const template of state.templates) {
      const row = document.createElement('div');
      row.className = 'template-item';
      row.dataset.templateId = String(template.id);
      const main = document.createElement('div');
      main.className = 'template-item-main';
      const name = document.createElement('span');
      name.className = 'template-item-name';
      name.textContent = template.name;
      const meta = document.createElement('span');
      meta.className = 'template-item-meta';
      meta.textContent = `项目：${template.project?.name || '未分组'} · ${PRIORITY_LABELS[template.priority] || template.priority} · ${(template.subtasks || []).length} 项清单`;
      main.append(name, meta);

      const actions = document.createElement('div');
      actions.className = 'template-item-actions';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn tiny edit-template';
      editBtn.dataset.templateId = String(template.id);
      editBtn.setAttribute('aria-label', `编辑模板：${template.name}`);
      editBtn.title = '编辑模板';
      editBtn.innerHTML = ICONS.edit;
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn tiny danger delete-template';
      delBtn.dataset.templateId = String(template.id);
      delBtn.setAttribute('aria-label', `删除模板：${template.name}`);
      delBtn.title = '删除模板';
      delBtn.innerHTML = ICONS.trash;
      actions.append(editBtn, delBtn);
      row.append(main, actions);
      els.templateList.append(row);
    }
  }

  async function openTemplateManager() {
    state.templateEditingId = null;
    await loadTemplates();
    els.templateForm.classList.add('hidden');
    els.templateListWrap.classList.remove('hidden');
    els.templateFormError.classList.add('hidden');
    renderTemplateList();
    els.templateDialog.showModal();
  }

  function showTemplateError(message, field) {
    els.templateFormError.textContent = message;
    els.templateFormError.classList.remove('hidden');
    const map = {
      name: els.templateName,
      title: els.templateTitle,
      projectId: els.templateProject,
      project: els.templateProject,
      subtasks: els.templateSubtaskInput,
    };
    const target = map[field] || els.templateName;
    if (target && typeof target.focus === 'function') target.focus();
  }

  function updateTemplateSubtaskCounter() {
    els.templateSubtaskCounter.textContent = `${state.templateSubtasks.length}/30`;
  }

  function renderTemplateSubtasks() {
    els.templateSubtasksList.textContent = '';
    updateTemplateSubtaskCounter();
    if (state.templateSubtasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'subtask-empty';
      empty.textContent = '还没有子任务。使用模板时会重置为未勾选。';
      els.templateSubtasksList.append(empty);
      return;
    }
    for (const item of state.templateSubtasks) {
      const li = document.createElement('li');
      li.className = 'subtask-edit-row';
      li.dataset.templateSubKey = String(item.key);
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 100;
      input.className = 'template-subtask-title';
      input.value = item.title;
      input.placeholder = '子任务标题';
      input.dataset.templateSubKey = String(item.key);
      input.setAttribute('aria-label', `模板清单项标题：${item.title || '未命名清单项'}`);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn tiny danger delete-template-subtask';
      del.dataset.templateSubKey = String(item.key);
      del.setAttribute('aria-label', `删除模板子任务：${item.title || '未命名子任务'}`);
      del.title = '删除子任务';
      del.innerHTML = ICONS.trash;
      li.append(input, del);
      els.templateSubtasksList.append(li);
    }
  }

  function addTemplateSubtask() {
    const title = els.templateSubtaskInput.value.trim();
    if (!title) {
      showTemplateError('子任务标题不能为空', 'subtasks');
      return;
    }
    if (title.length > 100) {
      showTemplateError('子任务标题不能超过 100 个字符', 'subtasks');
      return;
    }
    if (state.templateSubtasks.length >= 30) {
      showTemplateError('每个模板最多 30 个子任务', 'subtasks');
      return;
    }
    state.templateSubtasks.push({ key: state.nextTemplateSubtaskKey++, title });
    els.templateSubtaskInput.value = '';
    els.templateFormError.classList.add('hidden');
    renderTemplateSubtasks();
    els.templateSubtaskInput.focus();
  }

  function openTemplateForm(template = null) {
    state.templateEditingId = template ? template.id : null;
    els.templateListWrap.classList.add('hidden');
    els.templateForm.classList.remove('hidden');
    els.templateFormError.classList.add('hidden');
    els.templateName.value = template ? template.name : '';
    els.templateTitle.value = template ? template.title : '';
    els.templateNotes.value = template ? template.notes : '';
    const preferred = template ? template.projectId : makeProjectDefaultId();
    populateProjectSelect(els.templateProject, preferred ?? state.projects[0]?.id ?? null);
    els.templatePriority.value = template ? template.priority : 'medium';
    state.templateSubtasks = template
      ? (template.subtasks || []).map((st) => ({
          key: state.nextTemplateSubtaskKey++,
          title: typeof st === 'string' ? st : st.title,
        }))
      : [];
    els.templateSubtaskInput.value = '';
    renderTemplateSubtasks();
    els.templateName.focus();
  }

  function closeTemplateForm() {
    state.templateEditingId = null;
    els.templateForm.classList.add('hidden');
    els.templateListWrap.classList.remove('hidden');
    els.templateFormError.classList.add('hidden');
    renderTemplateList();
  }

  async function submitTemplateForm(event) {
    event.preventDefault();
    if (els.saveTemplateBtn.disabled) return;
    const name = els.templateName.value.trim();
    if (!name) {
      showTemplateError('请输入模板名称', 'name');
      return;
    }
    if (name.length > 30) {
      showTemplateError('模板名称不能超过 30 个字符', 'name');
      return;
    }
    const title = els.templateTitle.value.trim() || name;
    if (title.length > 100) {
      showTemplateError('任务标题不能超过 100 个字符', 'title');
      return;
    }
    const notes = els.templateNotes.value.trim();
    if (notes.length > 1000) {
      showTemplateError('备注不能超过 1000 个字符', 'notes');
      return;
    }
    const projectId = Number(els.templateProject.value);
    if (!projectId) {
      showTemplateError('请选择项目', 'projectId');
      return;
    }
    const subtasks = [];
    for (const item of state.templateSubtasks) {
      const stTitle = item.title.trim();
      if (!stTitle) {
        showTemplateError('子任务标题不能为空', 'subtasks');
        return;
      }
      if (stTitle.length > 100) {
        showTemplateError('子任务标题不能超过 100 个字符', 'subtasks');
        return;
      }
      subtasks.push({ title: stTitle });
    }
    const payload = { name, title, notes, projectId, priority: els.templatePriority.value, subtasks };
    els.saveTemplateBtn.disabled = true;
    els.saveTemplateBtn.textContent = '保存中…';
    try {
      if (state.templateEditingId) {
        await api(`/templates/${state.templateEditingId}`, { method: 'PATCH', body: payload });
      } else {
        await api('/templates', { method: 'POST', body: payload });
      }
      await loadTemplates();
      closeTemplateForm();
      if (els.templatePickerDialog.open) renderTemplatePicker();
      showToast('模板已保存');
    } catch (err) {
      const field = err instanceof ApiError && err.fields ? Object.keys(err.fields)[0] : null;
      showTemplateError(err.message || '保存模板失败，请稍后重试', field);
    } finally {
      els.saveTemplateBtn.disabled = false;
      els.saveTemplateBtn.textContent = '保存模板';
    }
  }

  async function deleteTemplate(template) {
    const ok = await askConfirm({
      title: '删除模板',
      message: `确定要删除模板「${template.name}」吗？删除模板不会影响已创建的任务。`,
      confirmText: '删除模板',
    });
    if (!ok) return;
    try {
      await api(`/templates/${template.id}`, { method: 'DELETE' });
      await loadTemplates();
      if (els.templateDialog.open) renderTemplateList();
      if (els.templatePickerDialog.open) renderTemplatePicker();
      showToast('模板已删除');
    } catch (err) {
      showToast(err.message || '删除模板失败', 'error');
    }
  }

  // ==================== 导出 / 导入 / 备份 ====================

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function backupTimestamp() {
    const now = new Date();
    return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  }

  async function exportJsonBackup() {
    try {
      const data = await api('/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      downloadBlob(`taskflow-backup-${backupTimestamp()}.json`, blob);
      showToast('已开始下载 JSON 备份');
      return true;
    } catch (err) {
      showToast(err.message || '导出失败，请检查浏览器下载权限', 'error');
      return false;
    }
  }

  async function exportCsv() {
    try {
      const data = await api('/export/csv');
      const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8' });
      downloadBlob(data.filename || `taskflow-tasks-${backupTimestamp()}.csv`, blob);
      showToast('已开始下载任务 CSV');
      return true;
    } catch (err) {
      showToast(err.message || '导出失败，请稍后重试', 'error');
      return false;
    }
  }

  function clearImportError() {
    els.importError.classList.add('hidden');
    els.importError.textContent = '';
  }

  function showImportError(message) {
    els.importError.textContent = message;
    els.importError.classList.remove('hidden');
  }

  function updateImportButtonState() {
    const file = state.importFile;
    const tooLarge = Boolean(state.importFileTooLarge);
    els.importBtn.disabled = !file || !els.importConfirmCheck.checked || tooLarge;
  }

  function openDataDialog() {
    state.importFile = null;
    state.importFileTooLarge = false;
    els.importFileInput.value = '';
    els.importFileName.textContent = '尚未选择文件';
    els.importConfirmCheck.checked = false;
    clearImportError();
    els.importBtn.disabled = true;
    els.importBtn.textContent = '开始恢复';
    els.dataDialog.showModal();
  }

  function handleImportFileChange() {
    const file = els.importFileInput.files && els.importFileInput.files[0];
    state.importFile = file || null;
    state.importFileTooLarge = false;
    clearImportError();
    if (!file) {
      els.importFileName.textContent = '尚未选择文件';
    } else {
      const kb = Math.max(1, Math.round(file.size / 1024));
      els.importFileName.textContent = `已选择：${file.name}（约 ${kb} KB）`;
      if (file.size > 5 * 1024 * 1024) {
        state.importFileTooLarge = true;
        showImportError('备份文件不能超过 5 MB');
      }
    }
    updateImportButtonState();
  }

  async function handleImport() {
    if (els.importBtn.disabled) return;
    const file = state.importFile;
    if (!file) {
      showImportError('请先选择备份文件');
      return;
    }
    clearImportError();
    let parsed;
    try {
      const text = await file.text();
      parsed = JSON.parse(text);
    } catch {
      showImportError('备份文件不是有效的 JSON');
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      showImportError('备份文件格式无效');
      return;
    }
    els.importBtn.disabled = true;
    els.importBtn.textContent = '恢复中…';
    try {
      const data = await api('/import', {
        method: 'POST',
        body: { ...parsed, nowLocal: nowLocalString() },
      });
      const imported = data.imported;
      if (els.dataDialog.open) els.dataDialog.close();
      await Promise.all([loadViews(), loadTemplates()]);
      setView({ type: 'all', id: null });
      resetAllFiltersForNavigation();
      clearSavedViewURL();
      state.calendarTasks = [];
      state.calendarUnscheduled = [];
      state.loaded = false;
      state.loadError = null;
      state.tasks = [];
      await refreshData();
      await refreshReminders();
      showToast(`恢复完成：${imported.projects} 个项目、${imported.tasks} 个任务、${imported.subtasks} 个子任务`);
    } catch (err) {
      showImportError(err.message || '导入失败，请稍后重试');
    } finally {
      els.importBtn.textContent = '开始恢复';
      updateImportButtonState();
    }
  }

  // ==================== 提醒中心 ====================

  function notificationsSupported() {
    return typeof window.Notification !== 'undefined';
  }

  function updateNotifyUi() {
    if (!notificationsSupported()) {
      els.enableBrowserNotifyBtn.disabled = true;
      els.enableBrowserNotifyBtn.textContent = '当前浏览器不支持系统通知';
      els.notifyPermissionHint.textContent = '提醒中心仍会正常记录提醒。';
      return;
    }
    const permission = window.Notification.permission;
    if (permission === 'granted') {
      els.enableBrowserNotifyBtn.disabled = true;
      els.enableBrowserNotifyBtn.textContent = '浏览器通知已开启';
      els.notifyPermissionHint.textContent = '系统通知已开启，仅在 TaskFlow 页面打开时生效。';
    } else if (permission === 'denied') {
      els.enableBrowserNotifyBtn.disabled = true;
      els.enableBrowserNotifyBtn.textContent = '通知已被浏览器阻止';
      els.notifyPermissionHint.textContent = '已拒绝通知权限，请在浏览器地址栏的网站设置中重新允许通知。';
    } else {
      els.enableBrowserNotifyBtn.disabled = false;
      els.enableBrowserNotifyBtn.textContent = '开启浏览器通知';
      els.notifyPermissionHint.textContent = '开启后可在页面打开时收到系统通知；不开启也会在提醒中心记录。';
    }
  }

  async function enableBrowserNotifications() {
    if (!notificationsSupported()) return;
    try {
      const result = await window.Notification.requestPermission();
      updateNotifyUi();
      if (result === 'granted') showToast('浏览器通知已开启');
      else if (result === 'denied') showToast('未获得通知权限，提醒仍会记录在提醒中心', 'error');
    } catch {
      updateNotifyUi();
    }
  }

  function reminderMetaText(reminder) {
    const parts = [`提醒：${formatLocalDateTime(reminder.scheduledFor)}`];
    if (reminder.task) {
      const due = reminder.task.dueTime
        ? formatDueDateTime(reminder.task.dueDate, reminder.task.dueTime)
        : formatMonthDay(reminder.task.dueDate);
      parts.push(`截止：${due}`);
      if (reminder.task.project) parts.push(reminder.task.project.name);
    }
    return parts.join(' · ');
  }

  function renderReminders() {
    if (state.unreadReminders > 0) {
      els.reminderUnread.textContent = String(state.unreadReminders);
      els.reminderUnread.classList.remove('hidden');
    } else {
      els.reminderUnread.classList.add('hidden');
      els.reminderUnread.textContent = '0';
    }
    els.reminderPanel.classList.toggle('hidden', !state.reminderPanelOpen);
    els.reminderBtn.setAttribute('aria-expanded', String(state.reminderPanelOpen));
    els.readAllRemindersBtn.disabled = state.unreadReminders === 0;
    updateNotifyUi();

    els.reminderList.textContent = '';
    if (state.reminders.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'reminder-empty';
      empty.textContent = '暂无提醒。给任务设置提醒后，到点会出现在这里。';
      els.reminderList.append(empty);
      return;
    }

    for (const reminder of state.reminders) {
      const item = document.createElement('div');
      item.className = `reminder-item${reminder.unread ? ' unread' : ''}`;
      item.dataset.reminderId = String(reminder.id);
      item.dataset.taskId = String(reminder.taskId);

      const top = document.createElement('div');
      top.className = 'reminder-item-top';
      const title = document.createElement('span');
      title.className = 'reminder-item-title';
      const taskTitle = reminder.task ? reminder.task.title : '任务已删除';
      title.textContent = taskTitle;
      top.append(title);
      if (reminder.missed) {
        const missed = document.createElement('span');
        missed.className = 'reminder-missed';
        missed.textContent = '已错过';
        top.append(missed);
      }
      item.append(top);

      const meta = document.createElement('div');
      meta.className = 'reminder-item-meta';
      meta.textContent = reminderMetaText(reminder);
      item.append(meta);

      if (reminder.task && !reminder.task.completed) {
        const actions = document.createElement('div');
        actions.className = 'reminder-actions';
        const completeBtn = document.createElement('button');
        completeBtn.type = 'button';
        completeBtn.className = 'btn btn-sm btn-secondary reminder-complete';
        completeBtn.dataset.reminderId = String(reminder.id);
        completeBtn.setAttribute('aria-label', `完成提醒任务：${taskTitle}`);
        completeBtn.textContent = '完成';

        const snoozeSelect = document.createElement('select');
        snoozeSelect.className = 'mini-select reminder-snooze-select';
        snoozeSelect.setAttribute('aria-label', `稍后提醒时间：${taskTitle}`);
        const options = [
          ['10', '10 分钟后'],
          ['60', '1 小时后'],
          ['tomorrow9', '明天 09:00'],
        ];
        for (const [value, label] of options) {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = label;
          snoozeSelect.append(option);
        }

        const snoozeBtn = document.createElement('button');
        snoozeBtn.type = 'button';
        snoozeBtn.className = 'btn btn-sm btn-secondary reminder-snooze';
        snoozeBtn.dataset.reminderId = String(reminder.id);
        snoozeBtn.setAttribute('aria-label', `稍后提醒：${taskTitle}`);
        snoozeBtn.textContent = '稍后提醒';
        actions.append(completeBtn, snoozeSelect, snoozeBtn);
        item.append(actions);
      } else {
        const done = document.createElement('div');
        done.className = 'reminder-item-meta';
        done.textContent = '任务已完成';
        item.append(done);
      }
      els.reminderList.append(item);
    }
  }

  async function refreshReminders() {
    try {
      const data = await api('/reminders');
      state.reminders = data.reminders;
      state.unreadReminders = data.unread;
      renderReminders();
    } catch {
      // 提醒接口失败不阻塞主流程
    }
  }

  function showBrowserNotification(reminder) {
    if (!notificationsSupported() || window.Notification.permission !== 'granted') return;
    try {
      const title = reminder.task ? reminder.task.title : '任务提醒';
      const body = reminder.task
        ? `${title} · 截止 ${formatDueDateTime(reminder.task.dueDate, reminder.task.dueTime)}`
        : title;
      const notification = new window.Notification('TaskFlow 提醒', {
        body,
        tag: `taskflow-reminder-${reminder.id}`,
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch {
      // 系统通知失败时保留提醒中心记录
    }
  }

  async function pollReminders(showNew = true) {
    if (pollInFlight) return;
    pollInFlight = true;
    try {
      const previousUnreadIds = new Set(state.reminders.filter((item) => item.unread).map((item) => item.id));
      const data = await api('/reminders/poll', {
        method: 'POST',
        body: { now: nowLocalString() },
      });
      state.reminders = data.reminders;
      state.unreadReminders = data.unread;
      renderReminders();
      const newItems = data.reminders.filter((item) => item.unread && !previousUnreadIds.has(item.id));
      if (showNew && newItems.length > 0) {
        for (const item of newItems) showBrowserNotification(item);
        if (newItems.length === 1) {
          showToast(`提醒：${truncateText(newItems[0].task ? newItems[0].task.title : '任务', 20)}`);
        } else {
          showToast(`您有 ${newItems.length} 条新提醒`);
        }
      }
    } catch {
      // 轮询失败静默重试
    } finally {
      pollInFlight = false;
    }
  }

  function startReminderPolling() {
    if (reminderTimer) window.clearInterval(reminderTimer);
    reminderTimer = window.setInterval(() => pollReminders(true), 30000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pollReminders(true);
    });
  }

  function snoozeUntilForMode(mode) {
    const now = nowLocalString();
    if (mode === '10') return addMinutesToLocal(now, 10);
    if (mode === '60') return addMinutesToLocal(now, 60);
    if (mode === 'tomorrow9') return `${addDaysString(1)}T09:00`;
    return null;
  }

  async function handleReminderComplete(reminderId) {
    const reminder = state.reminders.find((item) => item.id === reminderId);
    if (!reminder || !reminder.task) return;
    try {
      const task = (await api(`/tasks/${reminder.taskId}`)).task;
      if (!task) return;
      if (task.completed) {
        await api(`/reminders/${reminderId}/read`, { method: 'POST' });
        await refreshReminders();
        return;
      }
      const unfinished = (task.subtasks || []).filter((st) => !st.completed).length;
      if (unfinished > 0) {
        const ok = await askConfirm({
          title: '完成任务',
          message: `还有 ${unfinished} 个子任务未完成，完成父任务将同时勾选全部子任务。`,
          confirmText: '全部完成',
        });
        if (!ok) return;
      }
      const result = await api(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: { completed: true, completedDate: todayString(), nowLocal: nowLocalString() },
      });
      await api(`/reminders/${reminderId}/read`, { method: 'POST' }).catch(() => {});
      await refreshData();
      await refreshReminders();
      if (result.nextTask) showToast(`任务已完成，下次：${formatMonthDay(result.nextTask.dueDate)}`);
      else if (task.recurrence) showToast('任务已完成，重复已结束');
      else showToast('任务已完成');
    } catch (err) {
      showToast(err.message || '操作失败，请稍后重试', 'error');
      await refreshData();
      await refreshReminders();
    }
  }

  async function handleReminderSnooze(reminderId, mode) {
    const until = snoozeUntilForMode(mode);
    if (!until) return;
    try {
      const data = await api(`/reminders/${reminderId}/snooze`, {
        method: 'POST',
        body: { until, now: nowLocalString() },
      });
      state.reminders = data.reminders;
      state.unreadReminders = data.unread;
      renderReminders();
      showToast(`已设置稍后提醒：${formatLocalDateTime(data.snoozedUntil)}`);
    } catch (err) {
      showToast(err.message || '设置稍后提醒失败', 'error');
      await refreshReminders();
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

  // ==================== 空状态与通用操作 ====================

  function handleEmptyAction(action) {
    if (!action || action === 'none') return;
    if (action === 'clear-filters') {
      resetListFilters();
      if (state.view.type === 'all') clearAdvanced();
      if (state.view.type === 'saved') {
        clearAdvanced();
        markSavedModified();
      }
      refreshData();
    } else if (action === 'clear-advanced') {
      clearAdvanced();
      if (state.view.type === 'saved') markSavedModified();
      refreshData();
    } else if (action === 'new-task') {
      let dueDate = '';
      if (state.view.type === 'today') dueDate = todayString();
      else if (state.view.type === 'upcoming') dueDate = addDaysString(1);
      openTaskDialog(null, { dueDate });
    } else if (action === 'open-filters') {
      state.filterPanelOpen = true;
      renderFilters();
    } else if (action === 'restore-view') {
      restoreCurrentSavedView();
    } else if (action === 'go-all') {
      selectAllTasks();
    }
  }

  // ==================== 事件绑定 ====================

  function closeTopbarMenus() {
    els.moreMenu.classList.add('hidden');
    els.newTaskMenu.classList.add('hidden');
    els.moreBtn.setAttribute('aria-expanded', 'false');
    els.newTaskMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function closeReminderPanel() {
    if (!state.reminderPanelOpen) return;
    state.reminderPanelOpen = false;
    renderReminders();
  }

  function bindEvents() {
    // 侧边栏移动端
    els.menuBtn.addEventListener('click', openSidebar);
    els.sidebarClose.addEventListener('click', closeSidebar);
    els.sidebarBackdrop.addEventListener('click', closeSidebar);
    const desktopQuery = window.matchMedia('(min-width: 961px)');
    desktopQuery.addEventListener('change', (event) => {
      if (event.matches) closeSidebar();
    });

    // 侧边栏导航
    els.allTasksBtn.addEventListener('click', selectAllTasks);
    els.navTodayBtn.addEventListener('click', () => selectDateView('today'));
    els.navUpcomingBtn.addEventListener('click', () => selectDateView('upcoming'));
    els.navOverdueBtn.addEventListener('click', () => selectDateView('overdue'));
    els.navCalendarBtn.addEventListener('click', selectCalendarView);
    els.addProjectBtn.addEventListener('click', () => openProjectDialog(null));

    els.savedViewList.addEventListener('click', (event) => {
      const item = event.target.closest('.saved-view-item');
      if (!item) return;
      const id = Number(item.dataset.viewId);
      const saved = state.savedViews.find((v) => v.id === id);
      if (!saved) return;
      const actionBtn = event.target.closest('[data-view-action]');
      if (actionBtn) {
        event.stopPropagation();
        const action = actionBtn.dataset.viewAction;
        state.openViewMenuId = null;
        renderSidebar();
        if (action === 'rename') openViewNameDialog('rename', saved);
        else if (action === 'update') updateCurrentViewFromFilters();
        else if (action === 'delete') deleteSavedView(saved);
        return;
      }
      if (event.target.closest('.saved-view-more')) {
        event.stopPropagation();
        state.openViewMenuId = state.openViewMenuId === id ? null : id;
        renderSidebar();
        return;
      }
      if (event.target.closest('.saved-view-select')) {
        state.openViewMenuId = null;
        selectSavedView(id);
      }
    });

    els.projectList.addEventListener('click', (event) => {
      const item = event.target.closest('.project-item');
      if (!item) return;
      const id = Number(item.dataset.projectId);
      const project = state.projects.find((p) => p.id === id);
      if (!project) return;
      if (event.target.closest('.project-select')) selectProject(id);
      else if (event.target.closest('.edit-project')) openProjectDialog(project);
      else if (event.target.closest('.delete-project')) handleDeleteProject(project);
    });

    // 顶栏按钮与菜单
    els.newTaskBtn.addEventListener('click', () => {
      closeTopbarMenus();
      let dueDate = '';
      if (state.view.type === 'today') dueDate = todayString();
      else if (state.view.type === 'upcoming') dueDate = addDaysString(1);
      openTaskDialog(null, { dueDate });
    });

    els.newTaskMenuBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = els.newTaskMenu.classList.contains('hidden');
      closeTopbarMenus();
      if (willOpen) {
        els.newTaskMenu.classList.remove('hidden');
        els.newTaskMenuBtn.setAttribute('aria-expanded', 'true');
      }
    });

    els.moreBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = els.moreMenu.classList.contains('hidden');
      closeTopbarMenus();
      if (willOpen) {
        els.moreMenu.classList.remove('hidden');
        els.moreBtn.setAttribute('aria-expanded', 'true');
      }
    });

    els.newFromTemplateBtn.addEventListener('click', () => {
      closeTopbarMenus();
      openTemplatePicker();
    });
    els.manageTemplatesBtn.addEventListener('click', () => {
      closeTopbarMenus();
      openTemplateManager();
    });
    els.openDataDialogBtn.addEventListener('click', () => {
      closeTopbarMenus();
      openDataDialog();
    });

    els.reminderBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeTopbarMenus();
      state.reminderPanelOpen = !state.reminderPanelOpen;
      renderReminders();
      if (state.reminderPanelOpen) refreshReminders();
    });

    document.addEventListener('click', (event) => {
      if (!event.target.closest('.menu-anchor')) {
        els.moreMenu.classList.add('hidden');
        els.moreBtn.setAttribute('aria-expanded', 'false');
      }
      if (!event.target.closest('.new-task-split')) {
        els.newTaskMenu.classList.add('hidden');
        els.newTaskMenuBtn.setAttribute('aria-expanded', 'false');
      }
      if (state.reminderPanelOpen && !event.target.closest('#reminderPanel') && !event.target.closest('#reminderBtn')) {
        closeReminderPanel();
      }
      if (state.openViewMenuId !== null && !event.target.closest('.saved-view-item')) {
        state.openViewMenuId = null;
        renderSidebar();
      }
    });

    // 搜索 / 状态 / 排序 / 优先级
    els.searchInput.addEventListener('input', () => {
      if (searchTimer) window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        searchTimer = null;
        state.filters.q = els.searchInput.value;
        markSavedModified();
        renderFilterChips();
        refreshData();
      }, 200);
    });

    for (const btn of els.tabButtons) {
      btn.addEventListener('click', () => {
        const next = btn.dataset.status;
        if (state.filters.status === next) return;
        state.filters.status = next;
        state.batchMode = false;
        state.selectedTaskIds.clear();
        markSavedModified();
        refreshData();
      });
    }

    els.priorityFilter.addEventListener('change', () => {
      if (els.priorityFilter.disabled) return;
      state.filters.priority = els.priorityFilter.value;
      state.batchMode = false;
      state.selectedTaskIds.clear();
      refreshData();
    });

    els.sortSelect.addEventListener('change', () => {
      state.filters.sort = els.sortSelect.value;
      state.batchMode = false;
      state.selectedTaskIds.clear();
      markSavedModified();
      refreshData();
    });

    // 筛选面板
    els.filterBtn.addEventListener('click', () => {
      state.filterPanelOpen = !state.filterPanelOpen;
      state.openViewMenuId = null;
      renderFilters();
    });

    els.filterProjects.addEventListener('change', (event) => {
      const input = event.target.closest('input[type="checkbox"]');
      if (!input) return;
      const ids = Array.from(els.filterProjects.querySelectorAll('input[type="checkbox"]:checked'))
        .map((el) => Number(el.value))
        .sort((a, b) => a - b);
      state.filters.advanced.projectIds = ids;
      state.filters.priority = 'all';
      markSavedModified();
      state.filterPanelOpen = true;
      refreshData();
    });

    els.filterPriorities.addEventListener('change', () => {
      const checked = new Set(
        Array.from(els.filterPriorities.querySelectorAll('input[type="checkbox"]:checked')).map((el) => el.value)
      );
      state.filters.advanced.priorities = PRIORITY_ORDER.filter((p) => checked.has(p));
      state.filters.priority = 'all';
      markSavedModified();
      refreshData();
    });

    els.dueFilterType.addEventListener('change', () => {
      state.filters.advanced.dueType = els.dueFilterType.value;
      if (els.dueFilterType.value !== 'custom') {
        state.filters.advanced.dueFrom = '';
        state.filters.advanced.dueTo = '';
      }
      state.filters.priority = 'all';
      els.dueCustomRange.classList.toggle('hidden', els.dueFilterType.value !== 'custom');
      markSavedModified();
      refreshData();
    });

    els.dueFilterFrom.addEventListener('change', () => {
      state.filters.advanced.dueFrom = els.dueFilterFrom.value;
      markSavedModified();
      refreshData();
    });
    els.dueFilterTo.addEventListener('change', () => {
      state.filters.advanced.dueTo = els.dueFilterTo.value;
      markSavedModified();
      refreshData();
    });

    els.clearFilterPanelBtn.addEventListener('click', () => {
      clearAdvanced();
      markSavedModified();
      refreshData();
    });
    els.saveViewBtn.addEventListener('click', handleSaveViewFromPanel);

    els.filterChips.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-chip-type]');
      if (!btn) return;
      const type = btn.dataset.chipType;
      if (type === 'project') {
        state.filters.advanced.projectIds = [];
      } else if (type === 'priority') {
        state.filters.advanced.priorities = [];
      } else if (type === 'due') {
        state.filters.advanced.dueType = 'any';
        state.filters.advanced.dueFrom = '';
        state.filters.advanced.dueTo = '';
      } else if (type === 'q') {
        clearSearchInput();
      }
      markSavedModified();
      refreshData();
    });

    els.restoreViewBtn.addEventListener('click', restoreCurrentSavedView);
    els.updateViewBtn.addEventListener('click', updateCurrentViewFromFilters);

    // 快速添加
    els.quickAddForm.addEventListener('submit', submitQuickAdd);
    els.quickAddInput.addEventListener('input', renderQuickAddPreview);
    els.quickAddInput.addEventListener('compositionstart', () => {
      quickAddComposing = true;
    });
    els.quickAddInput.addEventListener('compositionend', () => {
      quickAddComposing = false;
      renderQuickAddPreview();
    });
    els.quickAddInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        els.quickAddInput.value = '';
        els.quickAddInput.removeAttribute('aria-invalid');
        renderQuickAddPreview();
      }
    });

    // 空状态
    els.emptyAction.addEventListener('click', () => handleEmptyAction(els.emptyAction.dataset.action));
    els.emptyActionSecondary.addEventListener('click', () => handleEmptyAction(els.emptyActionSecondary.dataset.action));

    // 清除已完成 / 重试
    els.clearCompletedBtn.addEventListener('click', handleClearCompleted);
    els.retryBtn.addEventListener('click', () => {
      state.loaded = false;
      state.loadError = null;
      render();
      refreshData();
    });

    // 批量操作
    els.batchManageBtn.addEventListener('click', enterBatchMode);
    els.batchExitBtn.addEventListener('click', exitBatchMode);
    els.batchSelectAllBtn.addEventListener('click', handleBatchSelectAll);
    els.batchBar.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-batch]');
      if (btn) {
        runBatchAction(btn.dataset.batch);
        return;
      }
      if (event.target.closest('#batchSetDueBtn')) {
        if (!els.batchDueDate.value) {
          showToast('请先选择批量截止日期', 'error');
          els.batchDueDate.focus();
          return;
        }
        runBatchAction('dueDate', { dueDate: els.batchDueDate.value });
      } else if (event.target.closest('#batchClearDueBtn')) {
        runBatchAction('dueDate', { dueDate: null });
      }
    });
    els.batchMoveProject.addEventListener('change', () => {
      const value = els.batchMoveProject.value;
      if (!value) return;
      runBatchAction('move', { projectId: Number(value) });
    });
    els.batchPriority.addEventListener('change', () => {
      const value = els.batchPriority.value;
      if (!value) return;
      runBatchAction('priority', { priority: value });
    });

    // 任务列表（事件委托）
    els.taskList.addEventListener('change', (event) => {
      const target = event.target;
      const item = target.closest('.task-item');
      if (!item) return;
      const task = state.tasks.find((t) => t.id === Number(item.dataset.taskId));
      if (!task) return;
      if (target.classList.contains('select-task')) {
        handleSelectTask(task.id, target.checked);
      } else if (target.classList.contains('subtask-inline-check')) {
        handleInlineSubtaskToggle(task, Number(target.dataset.subtaskId), target);
      } else if (target.closest('.task-check') && target.matches('input[type="checkbox"]')) {
        handleToggleTask(task, target);
      }
    });

    els.taskList.addEventListener('click', (event) => {
      const item = event.target.closest('.task-item');
      if (!item) return;
      const task = state.tasks.find((t) => t.id === Number(item.dataset.taskId));
      if (!task) return;
      if (event.target.closest('.edit-task')) openTaskDialog(task);
      else if (event.target.closest('.delete-task')) handleDeleteTask(task);
      else if (event.target.closest('.task-checklist-btn')) toggleExpandedSubtasks(task.id);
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
      if (!els.taskFormError.classList.contains('hidden')) clearTaskError();
    });
    els.taskNotes.addEventListener('input', () => {
      if (!els.taskFormError.classList.contains('hidden')) clearTaskError();
    });
    els.taskDueDate.addEventListener('change', () => {
      const value = els.taskDueDate.value;
      if (!value) {
        els.taskDueTime.value = '';
        els.taskDueTime.disabled = true;
        els.taskReminder.value = 'none';
        els.taskReminderCustom.value = '';
        els.taskRepeatType.value = 'none';
        els.taskRepeatEnd.value = '';
        updateRepeatUi();
      } else {
        els.taskDueTime.disabled = false;
      }
      updateReminderUi();
    });
    els.taskDueTime.addEventListener('change', updateReminderUi);
    els.taskRepeatType.addEventListener('change', () => {
      if (els.taskRepeatType.value !== 'none' && !els.taskDueDate.value) {
        els.taskDueDate.value = todayString();
        els.taskDueTime.disabled = false;
        updateReminderUi();
      }
      updateRepeatUi();
    });
    els.repeatLastDay.addEventListener('change', updateRepeatUi);
    els.taskReminder.addEventListener('change', updateReminderUi);
    els.taskReminderCustom.addEventListener('input', () => {
      els.taskReminderCustom.removeAttribute('aria-invalid');
      updateReminderUi();
    });

    els.taskSubtasksList.addEventListener('change', (event) => {
      const checkbox = event.target.closest('.dialog-subtask-check');
      if (!checkbox) return;
      const item = state.dialogSubtasks.find((s) => s.key === Number(checkbox.dataset.subKey));
      if (item) item.completed = checkbox.checked;
      const row = checkbox.closest('.subtask-edit-row');
      if (row) row.classList.toggle('done', checkbox.checked);
    });
    els.taskSubtasksList.addEventListener('input', (event) => {
      const input = event.target.closest('.dialog-subtask-title');
      if (!input) return;
      const item = state.dialogSubtasks.find((s) => s.key === Number(input.dataset.subKey));
      if (item) item.title = input.value;
    });
    els.taskSubtasksList.addEventListener('click', (event) => {
      const btn = event.target.closest('.delete-dialog-subtask');
      if (!btn) return;
      state.dialogSubtasks = state.dialogSubtasks.filter((s) => s.key !== Number(btn.dataset.subKey));
      renderDialogSubtasks();
    });
    els.addSubtaskBtn.addEventListener('click', addDialogSubtask);
    els.taskSubtaskInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        addDialogSubtask();
      }
    });

    // 重复任务删除选择对话框
    els.repeatDeleteClose.addEventListener('click', () => settleRepeatDelete('cancel'));
    els.repeatCancelBtn.addEventListener('click', () => settleRepeatDelete('cancel'));
    els.repeatSkipBtn.addEventListener('click', () => settleRepeatDelete('skip'));
    els.repeatEndBtn.addEventListener('click', () => settleRepeatDelete('end'));
    els.repeatDeleteDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      settleRepeatDelete('cancel');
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

    // 视图名称对话框
    els.viewNameClose.addEventListener('click', closeViewNameDialog);
    els.viewNameCancel.addEventListener('click', closeViewNameDialog);
    els.viewNameDialog.addEventListener('click', (event) => {
      if (event.target === els.viewNameDialog) closeViewNameDialog();
    });
    els.viewNameDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeViewNameDialog();
    });
    els.viewNameForm.addEventListener('submit', submitViewNameForm);
    els.viewNameInput.addEventListener('input', () => {
      updateViewNameCounter();
      if (!els.viewNameError.classList.contains('hidden')) clearViewNameError();
    });

    // 模板选择器
    els.templatePickerClose.addEventListener('click', () => els.templatePickerDialog.close());
    els.templatePickerCancel.addEventListener('click', () => els.templatePickerDialog.close());
    els.templateSearch.addEventListener('input', renderTemplatePicker);
    els.templatePickerList.addEventListener('click', (event) => {
      const btn = event.target.closest('.template-picker-item');
      if (btn) applyTemplate(Number(btn.dataset.templateId));
    });
    els.openTemplateManageFromPicker.addEventListener('click', () => {
      if (els.templatePickerDialog.open) els.templatePickerDialog.close();
      openTemplateManager();
    });

    // 模板管理
    els.templateDialogClose.addEventListener('click', () => {
      if (els.templateForm.classList.contains('hidden')) els.templateDialog.close();
      else closeTemplateForm();
    });
    els.newTemplateBtn.addEventListener('click', () => openTemplateForm(null));
    els.cancelTemplateEditBtn.addEventListener('click', closeTemplateForm);
    els.templateForm.addEventListener('submit', submitTemplateForm);
    els.templateList.addEventListener('click', (event) => {
      const editBtn = event.target.closest('.edit-template');
      if (editBtn) {
        const template = state.templates.find((t) => t.id === Number(editBtn.dataset.templateId));
        if (template) openTemplateForm(template);
        return;
      }
      const delBtn = event.target.closest('.delete-template');
      if (delBtn) {
        const template = state.templates.find((t) => t.id === Number(delBtn.dataset.templateId));
        if (template) deleteTemplate(template);
      }
    });
    els.templateSubtasksList.addEventListener('input', (event) => {
      const input = event.target.closest('.template-subtask-title');
      if (!input) return;
      const item = state.templateSubtasks.find((s) => s.key === Number(input.dataset.templateSubKey));
      if (item) item.title = input.value;
    });
    els.templateSubtasksList.addEventListener('click', (event) => {
      const btn = event.target.closest('.delete-template-subtask');
      if (!btn) return;
      state.templateSubtasks = state.templateSubtasks.filter((s) => s.key !== Number(btn.dataset.templateSubKey));
      renderTemplateSubtasks();
    });
    els.addTemplateSubtaskBtn.addEventListener('click', addTemplateSubtask);
    els.templateSubtaskInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        addTemplateSubtask();
      }
    });

    // 数据与备份
    els.dataDialogClose.addEventListener('click', () => els.dataDialog.close());
    els.exportJsonBtn.addEventListener('click', exportJsonBackup);
    els.exportCsvBtn.addEventListener('click', exportCsv);
    els.exportBeforeImportBtn.addEventListener('click', exportJsonBackup);
    els.importFileInput.addEventListener('change', handleImportFileChange);
    els.importConfirmCheck.addEventListener('change', updateImportButtonState);
    els.importBtn.addEventListener('click', handleImport);
    els.dataDialog.addEventListener('click', (event) => {
      if (event.target === els.dataDialog) els.dataDialog.close();
    });

    // 日历工具栏与筛选
    els.calPrevBtn.addEventListener('click', () => {
      state.calendar.month = addMonths(calendarGridRange(state.calendar.month).monthFirst, -1);
      els.calendarLoading.classList.remove('hidden');
      refreshData();
    });
    els.calNextBtn.addEventListener('click', () => {
      state.calendar.month = addMonths(calendarGridRange(state.calendar.month).monthFirst, 1);
      els.calendarLoading.classList.remove('hidden');
      refreshData();
    });
    els.calTodayBtn.addEventListener('click', () => {
      state.calendar.month = `${todayString().slice(0, 7)}-01`;
      els.calendarLoading.classList.remove('hidden');
      refreshData();
    });
    els.calProjectFilter.addEventListener('change', () => {
      state.calendar.projectId = els.calProjectFilter.value;
      els.calendarLoading.classList.remove('hidden');
      refreshData();
    });
    els.calShowCompleted.addEventListener('change', () => {
      state.calendar.showCompleted = els.calShowCompleted.checked;
      renderCalendar();
    });
    els.unscheduledToggle.addEventListener('click', () => {
      state.calendar.expandedUnscheduled = !state.calendar.expandedUnscheduled;
      renderCalendar();
    });

    // 日历任务格与拖拽
    els.calendarGridWrap.addEventListener('click', (event) => {
      const addBtn = event.target.closest('.calendar-cell-add');
      if (addBtn) {
        openNewTaskForDate(addBtn.dataset.date);
        return;
      }
      const moreBtn = event.target.closest('.calendar-more');
      if (moreBtn) {
        openCalendarDayDialog(moreBtn.dataset.date);
        return;
      }
      const chip = event.target.closest('.calendar-chip');
      if (chip) {
        const task = findCalendarTask(Number(chip.dataset.taskId));
        if (task) openTaskDialog(task);
        return;
      }
      const cell = event.target.closest('.calendar-cell');
      if (cell && cell.dataset.date && event.target === cell) openNewTaskForDate(cell.dataset.date);
    });
    els.calendarAgenda.addEventListener('click', (event) => {
      const addBtn = event.target.closest('.agenda-day-add');
      if (addBtn) {
        openNewTaskForDate(addBtn.dataset.date);
        return;
      }
      const taskBtn = event.target.closest('.agenda-task');
      if (taskBtn) {
        const task = findCalendarTask(Number(taskBtn.dataset.taskId));
        if (task) openTaskDialog(task);
      }
    });
    els.calendarDayClose.addEventListener('click', () => els.calendarDayDialog.close());
    els.calendarDayList.addEventListener('click', (event) => {
      const btn = event.target.closest('.calendar-day-item');
      if (!btn) return;
      if (els.calendarDayDialog.open) els.calendarDayDialog.close();
      const task = findCalendarTask(Number(btn.dataset.taskId));
      if (task) openTaskDialog(task);
    });

    els.calendarGridWrap.addEventListener('dragstart', handleCalendarDragStart);
    els.unscheduledList.addEventListener('dragstart', handleCalendarDragStart);
    els.calendarGridWrap.addEventListener('dragover', (event) => {
      const cell = event.target.closest('.calendar-cell');
      if (!cell) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      for (const el of els.calendarGridWrap.querySelectorAll('.calendar-cell.drag-over')) {
        if (el !== cell) el.classList.remove('drag-over');
      }
      cell.classList.add('drag-over');
    });
    els.calendarGridWrap.addEventListener('drop', (event) => {
      const cell = event.target.closest('.calendar-cell');
      if (!cell) return;
      event.preventDefault();
      let taskId = state.draggingTaskId;
      if (event.dataTransfer) {
        const raw = event.dataTransfer.getData('text/plain');
        if (raw) taskId = Number(raw);
      }
      clearCalendarDragClasses();
      state.draggingTaskId = null;
      if (taskId && cell.dataset.date) handleCalendarDrop(Number(taskId), cell.dataset.date);
    });
    document.addEventListener('dragend', () => {
      state.draggingTaskId = null;
      clearCalendarDragClasses();
    });

    // 提醒中心
    els.readAllRemindersBtn.addEventListener('click', async () => {
      try {
        const data = await api('/reminders/read-all', { method: 'POST' });
        state.reminders = data.reminders;
        state.unreadReminders = data.unread;
        renderReminders();
      } catch (err) {
        showToast(err.message || '操作失败', 'error');
      }
    });
    els.reminderList.addEventListener('click', (event) => {
      const completeBtn = event.target.closest('.reminder-complete');
      if (completeBtn) {
        handleReminderComplete(Number(completeBtn.dataset.reminderId));
        return;
      }
      const snoozeBtn = event.target.closest('.reminder-snooze');
      if (snoozeBtn) {
        const item = snoozeBtn.closest('.reminder-item');
        const select = item ? item.querySelector('.reminder-snooze-select') : null;
        handleReminderSnooze(Number(snoozeBtn.dataset.reminderId), select ? select.value : '10');
      }
    });
    els.enableBrowserNotifyBtn.addEventListener('click', enableBrowserNotifications);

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

    // 全局 Escape（不影响已打开的 dialog）
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      if (els.sidebar.classList.contains('open')) {
        closeSidebar();
        return;
      }
      if (state.batchMode) {
        exitBatchMode();
        return;
      }
      if (state.filterPanelOpen) {
        state.filterPanelOpen = false;
        renderFilters();
      }
    });
  }

  // ==================== 启动 ====================

  async function init() {
    buildColorSwatches();
    bindEvents();
    render();

    try {
      const [viewsRes, templatesRes] = await Promise.all([api('/views'), api('/templates')]);
      state.savedViews = viewsRes.views;
      state.templates = templatesRes.templates;
    } catch {
      // 主数据加载失败时由 refreshData 统一展示错误
    }

    const params = new URLSearchParams(window.location.search);
    const urlViewId = Number(params.get('view'));
    if (Number.isInteger(urlViewId) && urlViewId > 0 && state.savedViews.some((v) => v.id === urlViewId)) {
      applySavedViewToState(state.savedViews.find((v) => v.id === urlViewId));
    } else if (params.has('view')) {
      clearSavedViewURL();
    }

    await refreshData();
    await refreshReminders();
    await pollReminders(true);
    startReminderPolling();
  }

  init();
})();
