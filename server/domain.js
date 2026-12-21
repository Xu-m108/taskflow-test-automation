export const PRIORITIES = ['low', 'medium', 'high'];
export const MAX_TITLE_LENGTH = 100;
export const MAX_NOTES_LENGTH = 1000;
export const MAX_PROJECT_NAME_LENGTH = 30;
export const MAX_SUBTASKS = 30;
export const MAX_SUBTASK_TITLE_LENGTH = 100;
export const MAX_REMINDER_OFFSET = 10080;

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 9999) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  );
}

export function isValidTimeString(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidLocalDateTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  return isValidDateString(value.slice(0, 10)) && isValidTimeString(value.slice(11, 16));
}

export function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function localNowString(date = new Date()) {
  return `${localDateString(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function localTimeString(date = new Date()) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** 纯日期加减（按 UTC 计算，避免夏令时影响） */
export function addDays(dateString, offset) {
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + offset));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** 比较两个 YYYY-MM-DD，返回 -1 / 0 / 1 */
export function compareDateStrings(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** 将本地日期时间字符串（YYYY-MM-DDTHH:mm）当作无时区时间加减分钟 */
export function shiftLocalDateTime(localDateTime, minutes) {
  const [datePart, timePart] = localDateTime.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, hh, mm + minutes));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
}

/** 返回 a - b 的分钟差（两者均为 YYYY-MM-DDTHH:mm 本地时间字符串） */
export function diffLocalMinutes(a, b) {
  const parse = (value) => {
    const [datePart, timePart] = value.split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    const [hh, mm] = timePart.split(':').map(Number);
    return Date.UTC(y, m - 1, d, hh, mm);
  };
  return Math.round((parse(a) - parse(b)) / 60000);
}

/** 全天的提醒基准为到期日 09:00；有具体时间则用 dueDate + dueTime */
export function reminderAnchor(dueDate, dueTime) {
  return `${dueDate}T${dueTime || '09:00'}`;
}

export function computeReminderTime(dueDate, dueTime, offsetMinutes) {
  return shiftLocalDateTime(reminderAnchor(dueDate, dueTime), -Number(offsetMinutes || 0));
}

/** 判断任务在给定本地日期/时间下是否逾期（已完成任务永不逾期） */
export function isOverdue(dueDate, dueTime, completed, today, nowTime) {
  if (completed || !dueDate) return false;
  if (dueDate < today) return true;
  if (dueDate === today && dueTime && dueTime < nowTime) return true;
  return false;
}

/** 校验并规范化重复规则；返回 { value, error } */
export function normalizeRecurrence(raw, dueDate) {
  if (raw === null || raw === undefined) return { value: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { error: '重复规则格式无效' };
  const type = raw.type;
  if (!['daily', 'weekly', 'monthly'].includes(type)) return { error: '重复规则无效' };

  let endDate = null;
  if (raw.endDate !== undefined && raw.endDate !== null && raw.endDate !== '') {
    if (!isValidDateString(raw.endDate)) return { error: '重复结束日期格式无效' };
    endDate = raw.endDate;
  }
  if (dueDate && endDate && endDate < dueDate) {
    return { error: '重复结束日期不能早于截止日期' };
  }

  if (type === 'daily') {
    return { value: { type: 'daily', endDate } };
  }

  if (type === 'weekly') {
    if (!Array.isArray(raw.weekdays) || raw.weekdays.length === 0) {
      return { error: '请至少选择一天作为重复日' };
    }
    const weekdays = [...new Set(raw.weekdays)].sort((a, b) => a - b);
    if (weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
      return { error: '每周重复日无效' };
    }
    return { value: { type: 'weekly', weekdays, endDate } };
  }

  // monthly
  if (raw.lastDay === true) {
    return { value: { type: 'monthly', lastDay: true, day: null, endDate } };
  }
  if (!Number.isInteger(raw.day) || raw.day < 1 || raw.day > 31) {
    return { error: '每月重复日期需为 1–31 号，或选择每月最后一天' };
  }
  return { value: { type: 'monthly', lastDay: false, day: raw.day, endDate } };
}

export function parseRecurrence(json) {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** 给定基准日，找到严格晚于基准日的最近一次重复日期；受结束日期限制 */
export function nextOccurrenceDate(baseDate, recurrence) {
  if (!recurrence) return null;
  let next = null;
  const base = parseDateParts(baseDate);

  if (recurrence.type === 'daily') {
    next = addDays(baseDate, 1);
  } else if (recurrence.type === 'weekly') {
    const weekdays = new Set(recurrence.weekdays || []);
    for (let i = 1; i <= 7; i += 1) {
      const candidate = addDays(baseDate, i);
      const weekday = isoWeekday(candidate);
      if (weekdays.has(weekday)) {
        next = candidate;
        break;
      }
    }
  } else if (recurrence.type === 'monthly') {
    // 先看基准日所在月是否还有符合条件的日期，否则看后续月份
    for (let monthOffset = 0; monthOffset < 24 && !next; monthOffset += 1) {
      const y = base.y;
      const m = base.m - 1 + monthOffset;
      const year = y + Math.floor(m / 12);
      const month = ((m % 12) + 12) % 12;
      const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const day = recurrence.lastDay ? daysInMonth : Math.min(recurrence.day, daysInMonth);
      const candidate = `${year}-${pad2(month + 1)}-${pad2(day)}`;
      if (candidate > baseDate) next = candidate;
    }
  }

  if (!next) return null;
  if (recurrence.endDate && next > recurrence.endDate) return null;
  return next;
}

function parseDateParts(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return { y, m, d };
}

/** ISO 星期：周一 = 1 … 周日 = 7 */
export function isoWeekday(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function recurrenceLabel(recurrence) {
  if (!recurrence) return '';
  const end = recurrence.endDate ? `（至 ${recurrence.endDate}）` : '';
  if (recurrence.type === 'daily') return `每天${end}`;
  if (recurrence.type === 'weekly') {
    const names = ['一', '二', '三', '四', '五', '六', '日'];
    return `每周${(recurrence.weekdays || []).map((d) => names[d - 1]).join('、')}${end}`;
  }
  if (recurrence.type === 'monthly') {
    return recurrence.lastDay ? `每月最后一天${end}` : `每月${recurrence.day}日${end}`;
  }
  return '';
}

export function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}
