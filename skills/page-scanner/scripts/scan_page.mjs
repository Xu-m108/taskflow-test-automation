#!/usr/bin/env node
/**
 * page-scanner：用 Playwright 对指定页面/场景做轻量页面结构扫描。
 *
 * 功能：
 *  - 打开一个或多个页面场景（支持简单 actions：click/fill/select/check/uncheck/press/waitFor/wait）
 *  - 提取区域、标题、交互元素、推荐定位（testid / role+name / label / placeholder / id）、弱定位告警
 *  - 记录可见弹窗、alert/aria-live、页面触发的 API 请求（仅 method/path/status，不记录请求体）与控制台错误
 *  - 输出 page-map.json、page-map.md、screenshots/*.png
 *  - 不做全站爬取、不修改业务数据（只执行 scan plan 里显式声明的动作）
 *
 * 依赖：目标项目已安装 @playwright/test 或 playwright（在目标项目根目录运行本脚本）。
 * 用法：
 *   node <skill_dir>/scripts/scan_page.mjs --url http://127.0.0.1:3000 --out-dir page-scan-output
 *   node <skill_dir>/scripts/scan_page.mjs --config page-scan-plan.json --out-dir page-scan-output
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';

const HELP = `用法:
  node scan_page.mjs --url <url> [--name <name>] [--viewport 1440x900] [--channel chrome] [--storage-state <file>] [--out-dir <dir>] [--headed] [--no-screenshots]
  node scan_page.mjs --config <scan-plan.json> [--out-dir <dir>]

scan-plan.json 示例见 templates/scan-plan.template.json。
`;

function loadPlaywright() {
  const require = createRequire(path.join(process.cwd(), 'package.json'));
  for (const pkg of ['@playwright/test', 'playwright']) {
    try {
      const mod = require(pkg);
      if (mod.chromium) return mod;
    } catch {
      /* try next */
    }
  }
  throw new Error('找不到 @playwright/test 或 playwright。请在已安装 Playwright 的项目根目录运行，或先执行 npm i -D @playwright/test。');
}

function parseViewport(text) {
  const m = /^(\d+)x(\d+)$/i.exec(String(text || ''));
  if (!m) return { name: 'desktop', width: 1440, height: 900 };
  return { name: `${m[1]}x${m[2]}`, width: Number(m[1]), height: Number(m[2]) };
}

function resolvePageUrl(pageConfig, baseUrl) {
  const raw = pageConfig.url || pageConfig.path || '/';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (!baseUrl) throw new Error(`场景 ${pageConfig.name || ''} 使用相对路径 ${raw}，但未提供 baseUrl`);
  return baseUrl.replace(/\/$/, '') + (raw.startsWith('/') ? raw : '/' + raw);
}

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'page';
}

// ---------- action DSL ----------

function makeLocator(root, target) {
  if (!target || typeof target !== 'object') throw new Error('target 必须是对象，如 {"role":"button","name":"新建任务"}');
  if (target.testid) return root.getByTestId(String(target.testid));
  if (target.role) {
    const opts = {};
    if (target.name !== undefined) opts.name = target.name;
    if (target.exact !== undefined) opts.exact = Boolean(target.exact);
    if (target.level !== undefined) opts.level = Number(target.level);
    return root.getByRole(String(target.role), opts);
  }
  if (target.label) return root.getByLabel(String(target.label), target.exact !== undefined ? { exact: Boolean(target.exact) } : undefined);
  if (target.placeholder) return root.getByPlaceholder(String(target.placeholder), target.exact !== undefined ? { exact: Boolean(target.exact) } : undefined);
  if (target.text) return root.getByText(String(target.text), target.exact !== undefined ? { exact: Boolean(target.exact) } : undefined);
  if (target.selector) return root.locator(String(target.selector));
  throw new Error('target 需要 testid/role/label/placeholder/text/selector 之一：' + JSON.stringify(target));
}

function locate(page, target) {
  if (target.within) {
    return makeLocator(locate(page, target.within), target);
  }
  return makeLocator(page, target);
}

async function runActions(page, actions = []) {
  for (const action of actions) {
    if (!action || typeof action !== 'object') continue;
    if (action.goto) {
      await page.goto(String(action.goto), { waitUntil: 'domcontentloaded' });
    } else if (action.click) {
      await locate(page, action.click).click();
    } else if (action.fill) {
      await locate(page, action.fill).fill(String(action.value ?? ''));
    } else if (action.select) {
      await locate(page, action.select).selectOption(action.value);
    } else if (action.check) {
      await locate(page, action.check).check();
    } else if (action.uncheck) {
      await locate(page, action.uncheck).uncheck();
    } else if (action.waitFor) {
      await locate(page, action.waitFor).waitFor({ state: 'visible' });
    } else if (action.press) {
      if (typeof action.press === 'string') await page.keyboard.press(action.press);
      else await locate(page, action.press.target).press(action.press.key);
    } else if (action.wait) {
      await page.waitForTimeout(Math.min(Number(action.wait) || 0, 5000));
    } else {
      throw new Error('未知 action：' + JSON.stringify(action));
    }
  }
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
    let y = 0;
    let last = -1;
    for (let i = 0; i < 30; i++) {
      y += step;
      window.scrollTo(0, y);
      await sleep(120);
      const max = document.documentElement.scrollHeight;
      if (y >= max || document.documentElement.scrollHeight === last) break;
      last = document.documentElement.scrollHeight;
    }
    window.scrollTo(0, 0);
  });
}

// ---------- 页面结构提取（在浏览器页面上下文中执行） ----------

function extractPageStructure(arg) {
  const { maxElements = 150, testIdAttrs = ['data-testid', 'data-test', 'data-qa', 'data-cy'] } = arg || {};
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const INTERACTIVE_ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'tab', 'menuitem', 'option', 'switch', 'textbox', 'searchbox', 'combobox', 'slider', 'spinbutton']);
  const LANDMARK_ROLES = new Set(['banner', 'navigation', 'main', 'complementary', 'contentinfo', 'region', 'dialog', 'alertdialog', 'tablist', 'table', 'list', 'form', 'search']);

  function visible(el) {
    if (!(el instanceof Element)) return false;
    if (el.closest('[hidden], [aria-hidden="true"]')) return false;
    try {
      if (el.checkVisibility && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })) return false;
    } catch {
      /* ignore */
    }
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }

  function roleOf(el) {
    const explicit = clean(el.getAttribute('role')).split(' ')[0];
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === 'button') return 'button';
    if (tag === 'a' && el.hasAttribute('href')) return 'link';
    if (tag === 'textarea') return 'textbox';
    if (tag === 'select') return 'combobox';
    if (tag === 'dialog') return 'dialog';
    if (tag === 'nav') return 'navigation';
    if (tag === 'main') return 'main';
    if (tag === 'aside') return 'complementary';
    if (tag === 'header') return 'banner';
    if (tag === 'footer') return 'contentinfo';
    if (tag === 'form') return 'form';
    if (tag === 'table') return 'table';
    if (tag === 'ul' || tag === 'ol') return 'list';
    if (/^h[1-6]$/.test(tag)) return 'heading';
    if (tag === 'img') return 'img';
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (type === 'checkbox') return 'checkbox';
      if (type === 'radio') return 'radio';
      if (type === 'range') return 'slider';
      if (type === 'number') return 'spinbutton';
      if (type === 'search') return 'searchbox';
      if (['submit', 'button', 'reset', 'image'].includes(type)) return 'button';
      if (type !== 'hidden') return 'textbox';
    }
    return '';
  }

  function accessibleName(el) {
    const aria = clean(el.getAttribute('aria-label'));
    if (aria) return aria;
    const labelledby = clean(el.getAttribute('aria-labelledby'));
    if (labelledby) {
      const t = labelledby.split(/\s+/).map((id) => clean(document.getElementById(id)?.innerText || document.getElementById(id)?.textContent || '')).filter(Boolean).join(' ');
      if (t) return t;
    }
    if (el.labels && el.labels.length) {
      const t = [...el.labels].map((l) => clean(l.innerText || l.textContent || '')).filter(Boolean).join(' ');
      if (t) return t;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (['submit', 'button', 'reset'].includes(type) && clean(el.value)) return clean(el.value);
      if (clean(el.getAttribute('placeholder'))) return clean(el.getAttribute('placeholder'));
    }
    if (tag === 'textarea' && clean(el.getAttribute('placeholder'))) return clean(el.getAttribute('placeholder'));
    const title = clean(el.getAttribute('title'));
    if (title) return title;
    if (['button', 'a', 'summary', 'option', 'label', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'li'].includes(tag) || INTERACTIVE_ROLES.has(roleOf(el))) {
      return clean(el.innerText || el.textContent || '').slice(0, 100);
    }
    if (tag === 'img') return clean(el.getAttribute('alt'));
    return '';
  }

  function testIdOf(el) {
    for (const attr of testIdAttrs) {
      const v = clean(el.getAttribute(attr));
      if (v) return { attr, value: v };
    }
    return null;
  }

  function labelOf(el) {
    if (el.labels && el.labels.length) {
      const t = [...el.labels].map((l) => clean(l.innerText || l.textContent || '')).filter(Boolean).join(' ');
      return t || '';
    }
    const id = el.getAttribute('id');
    if (id) {
      const lbl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (lbl) return clean(lbl.innerText || lbl.textContent || '');
    }
    return '';
  }

  function scopeDialog(el) {
    const dlg = el.closest('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]');
    if (!dlg) return null;
    let name = clean(dlg.getAttribute('aria-label'));
    if (!name) {
      const lb = clean(dlg.getAttribute('aria-labelledby'));
      if (lb) name = lb.split(/\s+/).map((id) => clean(document.getElementById(id)?.innerText || document.getElementById(id)?.textContent || '')).filter(Boolean).join(' ');
    }
    if (!name) {
      const h = dlg.querySelector('h1, h2, h3, h4, [role="heading"]');
      if (h) name = accessibleName(h);
    }
    const tid = testIdOf(dlg);
    return {
      name: name || '',
      testId: tid ? tid.value : '',
      tag: dlg.tagName.toLowerCase(),
      selector: tid ? `[${tid.attr}="${tid.value}"]` : dlg.id ? `#${dlg.id}` : null,
    };
  }

  function quote(s) {
    return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  }

  function locatorFor(el, role, name, tid, label) {
    const placeholder = clean(el.getAttribute('placeholder'));
    const id = el.getAttribute('id');
    const alts = [];
    if (tid) {
      alts.push(tid.attr === 'data-testid' ? `getByTestId(${quote(tid.value)})` : `locator('[${tid.attr}="${tid.value}"]')`);
      if (name && role && (INTERACTIVE_ROLES.has(role) || role === 'heading')) alts.push(`getByRole(${quote(role)}, { name: ${quote(name)}, exact: true })`);
      if (label) alts.push(`getByLabel(${quote(label)})`);
      if (id) alts.push(`#${id}`);
      return { recommended: alts[0], kind: 'testid', stability: 'high', alternatives: alts.slice(1) };
    }
    if (label && ['input', 'select', 'textarea'].includes(el.tagName.toLowerCase()) && !['submit', 'button', 'reset'].includes((el.getAttribute('type') || '').toLowerCase())) {
      if (role && name && name !== label) alts.push(`getByRole(${quote(role)}, { name: ${quote(name)} })`);
      if (id) alts.push(`#${id}`);
      return { recommended: `getByLabel(${quote(label)})`, kind: 'label', stability: 'high', alternatives: alts };
    }
    if (role && name && name !== placeholder) {
      if (placeholder) alts.push(`getByPlaceholder(${quote(placeholder)})`);
      if (id) alts.push(`#${id}`);
      const stability = INTERACTIVE_ROLES.has(role) || role === 'heading' || LANDMARK_ROLES.has(role) ? 'high' : 'medium';
      return { recommended: `getByRole(${quote(role)}, { name: ${quote(name)}, exact: true })`, kind: 'role', stability, alternatives: alts };
    }
    if (placeholder && ['input', 'textarea'].includes(el.tagName.toLowerCase())) {
      if (id) alts.push(`#${id}`);
      return { recommended: `getByPlaceholder(${quote(placeholder)})`, kind: 'placeholder', stability: 'medium', alternatives: alts };
    }
    if (id) {
      return { recommended: `#${id}`, kind: 'id', stability: 'medium', alternatives: [] };
    }
    if (name) {
      return { recommended: `getByText(${quote(name)}, { exact: true })`, kind: 'text', stability: 'weak', alternatives: [] };
    }
    return { recommended: null, kind: 'none', stability: 'weak', alternatives: [] };
  }

  const all = [...document.querySelectorAll('body *')];
  const elements = [];
  const recognizable = new Set([...INTERACTIVE_ROLES, ...LANDMARK_ROLES, 'alert', 'status', 'heading', 'img', 'listitem']);
  const cssSel = 'button, a[href], input:not([type="hidden"]), select, textarea, dialog, [role], [contenteditable="true"], [data-testid], [data-test], [data-qa], [data-cy], [aria-live], iframe';

  for (const el of all) {
    if (elements.length >= maxElements) break;
    if (el.closest('script, style, noscript, template')) continue;
    if (!el.matches(cssSel)) continue;
    if (!visible(el)) continue;
    const tag = el.tagName.toLowerCase();
    const role = roleOf(el);
    const tid = testIdOf(el);
    const name = accessibleName(el);
    const label = labelOf(el);
    const isInteractiveTag = ['button', 'a', 'input', 'select', 'textarea'].includes(tag) || el.isContentEditable;
    const isRecognizable = recognizable.has(role);
    // 只收集：可交互元素、有 testid 的元素、有语义的 landmark/alert/dialog；跳过纯装饰/容器
    if (!isInteractiveTag && !tid && !isRecognizable) continue;
    if (role === 'listitem' && !tid) continue;
    if (role === 'img' && !tid) continue;
    const placeholder = clean(el.getAttribute('placeholder'));
    const labelForLocator = label && !['submit', 'button', 'reset'].includes((el.getAttribute('type') || '').toLowerCase()) ? label : '';
    const locator = locatorFor(el, role, name, tid, labelForLocator);
    const dialog = scopeDialog(el);
    const type = clean(el.getAttribute('type')).toLowerCase();
    elements.push({
      tag,
      role: role || null,
      name: name || null,
      testId: tid ? tid.value : null,
      testIdAttr: tid ? tid.attr : null,
      id: el.getAttribute('id') || null,
      inputType: type || null,
      placeholder: placeholder || null,
      label: label || null,
      href: tag === 'a' ? el.getAttribute('href') : null,
      disabled: Boolean(el.disabled) || el.getAttribute('aria-disabled') === 'true',
      checked: ['checkbox', 'radio'].includes(type) ? Boolean(el.checked) : (el.getAttribute('aria-checked') ?? null),
      required: Boolean(el.required) || el.getAttribute('aria-required') === 'true',
      expanded: el.getAttribute('aria-expanded'),
      interactive: Boolean(isInteractiveTag) || INTERACTIVE_ROLES.has(role),
      inDialog: dialog ? (dialog.name || dialog.testId || dialog.tag) : null,
      dialogScope: dialog,
      locator,
    });
  }

  const landmarks = [];
  for (const el of all) {
    const tag = el.tagName.toLowerCase();
    const role = roleOf(el);
    const isLandmark = ['header', 'nav', 'main', 'aside', 'footer', 'section', 'form'].includes(tag) || ['banner', 'navigation', 'main', 'complementary', 'contentinfo', 'region', 'search'].includes(role);
    if (!isLandmark) continue;
    if (!visible(el)) continue;
    if (landmarks.length >= 60) break;
    const tid = testIdOf(el);
    landmarks.push({
      tag,
      role: role || null,
      name: clean(el.getAttribute('aria-label')) || null,
      testId: tid ? tid.value : null,
      id: el.getAttribute('id') || null,
      heading: accessibleName(el).slice(0, 80) || null,
    });
  }

  const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')]
    .filter(visible)
    .slice(0, 40)
    .map((el) => ({ level: Number(el.getAttribute('aria-level')) || Number((/^h([1-6])$/i.exec(el.tagName) || [])[1]) || 2, text: accessibleName(el) || clean(el.innerText).slice(0, 120) }));

  const dialogs = [...document.querySelectorAll('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]')]
    .filter(visible)
    .map((el) => {
      const tid = testIdOf(el);
      return { name: accessibleName(el) || null, testId: tid ? tid.value : null, id: el.getAttribute('id') || null, tag: el.tagName.toLowerCase(), modal: el.open === true || el.getAttribute('aria-modal') === 'true' };
    });

  const alerts = [...document.querySelectorAll('[role="alert"], [role="status"], [aria-live]')]
    .filter(visible)
    .slice(0, 30)
    .map((el) => ({ role: el.getAttribute('role') || 'aria-live', live: el.getAttribute('aria-live'), text: clean(el.innerText || el.textContent || '').slice(0, 200), testId: testIdOf(el)?.value || null }));

  const weak = elements.filter((e) => e.locator.stability === 'weak');
  const noName = elements.filter((e) => e.interactive && !e.name && !e.testId && !e.placeholder);
  const noContract = elements.filter((e) => e.interactive && !e.testId && e.locator.kind !== 'role' && e.locator.kind !== 'label');

  return {
    title: document.title,
    url: location.href,
    headings,
    landmarks,
    dialogs,
    alerts,
    elements,
    stats: {
      totalElements: elements.length,
      interactive: elements.filter((e) => e.interactive).length,
      testIdCount: elements.filter((e) => e.testId).length,
      weakLocatorCount: weak.length,
      missingAccessibleNameCount: noName.length,
      interactiveWithoutStrongContractCount: noContract.length,
      truncated: elements.length >= maxElements,
    },
    weakLocators: weak.slice(0, 40).map((e) => ({ tag: e.tag, role: e.role, name: e.name, id: e.id, inDialog: e.inDialog })),
    missingAccessibleName: noName.slice(0, 40).map((e) => ({ tag: e.tag, role: e.role, id: e.id, dialog: e.inDialog })),
    textSummary: clean(document.body.innerText || '').slice(0, 1500),
  };
}

// ---------- Markdown 报告 ----------

function mdEscape(s) {
  return String(s ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();
}

function locatorText(loc, inDialog) {
  if (!loc.recommended) return '（无稳定定位，需补充 testid / aria-label）';
  const scope = inDialog ? `[dialog: ${inDialog}] ` : '';
  return scope + '`' + loc.recommended + '`';
}

function renderMarkdown(result) {
  const lines = [];
  lines.push('# 页面结构扫描报告（page-scanner）');
  lines.push('');
  lines.push(`- 扫描时间：${result.meta.scannedAt}`);
  lines.push(`- baseUrl：${result.meta.baseUrl || '（未提供）'}`);
  lines.push(`- 浏览器：${result.meta.browser}`);
  lines.push(`- 扫描场景数：${result.scans.length}（视口：${result.meta.viewports.map((v) => `${v.name} ${v.width}x${v.height}`).join('、')}）`);
  lines.push('- 说明：只记录稳定定位契约（testid / role+name / label / placeholder / id）与 API，不保存整页 DOM；弱定位元素已在各场景“需关注”中列出。');
  lines.push('');
  lines.push('## 概览');
  lines.push('');
  lines.push('| 场景 | 视口 | URL | 交互元素 | 有 testid | 弱定位 | 无可用名称 | 弹窗 | 状态 |');
  lines.push('| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |');
  for (const s of result.scans) {
    if (s.error) {
      lines.push(`| ${mdEscape(s.name)} | ${mdEscape(s.viewport.name)} | ${mdEscape(s.url || '')} | - | - | - | - | - | ❌ ${mdEscape(s.error)} |`);
    } else {
      lines.push(`| ${mdEscape(s.name)} | ${mdEscape(s.viewport.name)} | ${mdEscape(s.url)} | ${s.stats.interactive} | ${s.stats.testIdCount} | ${s.stats.weakLocatorCount} | ${s.stats.missingAccessibleNameCount} | ${s.dialogs.length} | ✅ |`);
    }
  }
  lines.push('');

  for (const s of result.scans) {
    lines.push(`## ${s.name}（${s.viewport.name} ${s.viewport.width}x${s.viewport.height}）`);
    lines.push('');
    if (s.error) {
      lines.push(`> 扫描失败：${s.error}`);
      lines.push('');
      continue;
    }
    lines.push(`- URL：${s.url}`);
    lines.push(`- 标题：${s.title || '（空）'}`);
    if (s.notes) lines.push(`- 备注：${s.notes}`);
    if (s.screenshot) lines.push(`- 截图：\`${s.screenshot}\``);
    if (s.truncated) lines.push(`- ⚠️ 元素数量达到上限 ${result.meta.maxElements}，结果已截断；可提高 maxElements 或拆分场景。`);
    lines.push('');
    lines.push('### 标题与区域');
    lines.push('');
    if (s.headings.length) {
      lines.push('**标题**：');
      for (const h of s.headings) lines.push(`- H${h.level}：${mdEscape(h.text)}`);
    } else lines.push('- 标题：无');
    if (s.landmarks.length) {
      lines.push('');
      lines.push('**区域 / Landmark**：');
      for (const l of s.landmarks) {
        const bits = [`<${l.tag}>`];
        if (l.role) bits.push(`role=${l.role}`);
        if (l.name) bits.push(`aria-label="${mdEscape(l.name)}"`);
        if (l.testId) bits.push(`testid=${l.testId}`);
        if (l.id) bits.push(`#${l.id}`);
        lines.push(`- ${bits.join(' · ')}`);
      }
    }
    lines.push('');
    lines.push('### 关键元素与定位建议');
    lines.push('');
    lines.push('| 角色 | 可访问名称 | TestID | 推荐定位 | 稳定性 | 说明 |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const e of s.elements) {
      const role = [e.role, e.inputType ? `(${e.inputType})` : ''].filter(Boolean).join(' ') || e.tag;
      const extras = [];
      if (e.inDialog) extras.push(`in dialog: ${e.inDialog}`);
      if (e.disabled) extras.push('disabled');
      if (e.required) extras.push('required');
      if (e.checked === true) extras.push('checked');
      if (e.checked === false) extras.push('unchecked');
      if (e.placeholder) extras.push(`placeholder="${e.placeholder}"`);
      if (e.id) extras.push(`#${e.id}`);
      if (e.href) extras.push(`href=${e.href}`);
      lines.push(`| ${mdEscape(role)} | ${mdEscape(e.name || '')} | ${mdEscape(e.testId || '')} | ${mdEscape(locatorText(e.locator, e.inDialog))} | ${e.locator.stability} | ${mdEscape(extras.join('；'))} |`);
    }
    lines.push('');
    lines.push('### 弹窗与动态提示');
    lines.push('');
    if (s.dialogs.length) {
      for (const d of s.dialogs) lines.push(`- 弹窗：${mdEscape(d.name || '（无名称）')}${d.testId ? ` · testid=${d.testId}` : ''}${d.id ? ` · #${d.id}` : ''}`);
    } else lines.push('- 当前无可见弹窗');
    if (s.alerts.length) {
      for (const a of s.alerts) lines.push(`- 提示（${a.role}${a.live ? ` aria-live=${a.live}` : ''}）：${mdEscape(a.text || '（空）')}${a.testId ? ` · testid=${a.testId}` : ''}`);
    } else lines.push('- 当前无可见 alert / aria-live 提示');
    lines.push('');
    lines.push('### 触发的 API（仅 method/path/status，不记录请求体）');
    lines.push('');
    if (s.apiRequests.length) {
      lines.push('| 方法 | 路径 | 状态 | 类型 |');
      lines.push('| --- | --- | ---: | --- |');
      for (const r of s.apiRequests) lines.push(`| ${r.method} | ${mdEscape(r.path)} | ${r.status} | ${r.resourceType} |`);
    } else lines.push('- 未捕获到 XHR/fetch/document 请求');
    lines.push('');
    if (s.consoleErrors.length) {
      lines.push('### 控制台错误');
      lines.push('');
      for (const e of s.consoleErrors) lines.push(`- ${mdEscape(e)}`);
      lines.push('');
    }
    lines.push('### 需关注（弱定位 / 缺少可访问名称 / 缺少稳定契约）');
    lines.push('');
    if (!s.weakLocators.length && !s.missingAccessibleName.length) {
      lines.push('- 未发现明显问题（仍建议人工复核关键元素）');
    } else {
      if (s.missingAccessibleName.length) {
        lines.push(`- **缺少可访问名称的交互元素**（建议补 aria-label / label / testid）：`);
        for (const e of s.missingAccessibleName) lines.push(`  - <${e.tag}> role=${e.role || '?'}${e.id ? ` #${e.id}` : ''}${e.dialog ? `（弹窗：${e.dialog}）` : ''}`);
      }
      if (s.weakLocators.length) {
        lines.push(`- **弱定位元素**（建议补 data-testid 或可访问名称）：`);
        for (const e of s.weakLocators) lines.push(`  - <${e.tag}> role=${e.role || '?'} name=${mdEscape(e.name || '（空）')}${e.id ? ` #${e.id}` : ''}${e.inDialog ? `（弹窗：${e.dialog}）` : ''}`);
      }
    }
    lines.push('');
    if (s.ariaSnapshot) {
      lines.push('<details><summary>可访问性树摘要（ariaSnapshot，截断）</summary>');
      lines.push('');
      lines.push('```yaml');
      lines.push(s.ariaSnapshot);
      lines.push('```');
      lines.push('');
      lines.push('</details>');
      lines.push('');
    }
  }
  lines.push('---');
  lines.push('由 page-scanner 自动生成；建议将本报告与人工补充记录（`tests/<需求标题>/page-recon.md` 或需求 README）一起交给 E2E 测试编写流程。');
  return lines.join('\n') + '\n';
}

// ---------- 主流程 ----------

async function main() {
  const { values: args } = parseArgs({
    options: {
      url: { type: 'string' },
      name: { type: 'string' },
      viewport: { type: 'string' },
      channel: { type: 'string' },
      'storage-state': { type: 'string' },
      'out-dir': { type: 'string' },
      config: { type: 'string' },
      headed: { type: 'boolean', default: false },
      'no-screenshots': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (args.help) {
    console.log(HELP);
    return;
  }

  let plan;
  if (args.config) {
    const configPath = path.resolve(args.config);
    plan = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    plan._dir = path.dirname(configPath);
  } else if (args.url) {
    const viewport = parseViewport(args.viewport);
    plan = { baseUrl: '', viewports: [viewport], pages: [{ name: args.name || 'home', url: args.url, actions: [] }], _dir: process.cwd() };
  } else {
    console.error('需要 --url 或 --config。\n\n' + HELP);
    process.exitCode = 2;
    return;
  }

  const outDir = path.resolve(args['out-dir'] || plan.outputDir || 'page-scan-output');
  const screenshots = !args['no-screenshots'] && plan.screenshots !== false;
  fs.mkdirSync(path.join(outDir, 'screenshots'), { recursive: true });

  const viewports = Array.isArray(plan.viewports) && plan.viewports.length
    ? plan.viewports.map((v) => ({ name: v.name || `${v.width}x${v.height}`, width: Number(v.width) || 1440, height: Number(v.height) || 900 }))
    : [{ name: 'desktop', width: 1440, height: 900 }];
  const pages = Array.isArray(plan.pages) ? plan.pages : [];
  if (!pages.length) throw new Error('scan plan 至少需要一个 pages 场景');

  const storageStateRaw = args['storage-state'] || plan.storageState;
  let storageState;
  if (storageStateRaw) {
    storageState = path.isAbsolute(storageStateRaw) ? storageStateRaw : path.resolve(plan._dir || process.cwd(), storageStateRaw);
    if (!fs.existsSync(storageState)) throw new Error(`storageState 文件不存在: ${storageState}`);
  }

  const { chromium } = loadPlaywright();
  const preferredChannel = args.channel || plan.channel || 'chrome';
  let browser;
  let browserLabel = '';
  try {
    browser = await chromium.launch({ headless: !args.headed, channel: preferredChannel });
    browserLabel = `Chromium (channel=${preferredChannel})${args.headed ? ' headed' : ' headless'}`;
  } catch (err) {
    if (preferredChannel) {
      console.error(`[WARN] 使用 channel=${preferredChannel} 启动失败：${String(err.message || err).split('\n')[0]}；尝试使用 Playwright 默认 Chromium。`);
      browser = await chromium.launch({ headless: !args.headed });
      browserLabel = `Chromium (default)${args.headed ? ' headed' : ' headless'}`;
    } else throw err;
  }

  const maxElements = Number(plan.maxElements) || 150;
  const timeout = Number(plan.timeout) || 15000;
  const scans = [];
  let failures = 0;

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      locale: plan.locale || 'zh-CN',
      storageState,
    });
    for (const pageConfig of pages) {
      const name = pageConfig.name || `page-${scans.length + 1}`;
      const url = resolvePageUrl(pageConfig, plan.baseUrl);
      const scan = {
        name, viewport, url, notes: pageConfig.notes || '', error: null,
        title: '', headings: [], landmarks: [], dialogs: [], alerts: [], elements: [],
        stats: {}, weakLocators: [], missingAccessibleName: [], textSummary: '',
        apiRequests: [], consoleErrors: [], ariaSnapshot: '', screenshot: null,
      };
      const page = await context.newPage();
      page.setDefaultTimeout(timeout);
      const requests = new Map();
      const consoleErrors = [];
      page.on('response', (res) => {
        try {
          const req = res.request();
          const rt = req.resourceType();
          if (!['xhr', 'fetch', 'document'].includes(rt)) return;
          const u = new URL(res.url());
          const key = `${req.method()} ${u.pathname}${u.search} ${res.status()}`;
          if (!requests.has(key)) requests.set(key, { method: req.method(), path: u.pathname + u.search, status: res.status(), resourceType: rt });
        } catch {
          /* ignore */
        }
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error' && consoleErrors.length < 20) consoleErrors.push(msg.text().slice(0, 300));
      });
      page.on('pageerror', (err) => {
        if (consoleErrors.length < 20) consoleErrors.push('pageerror: ' + String(err.message || err).slice(0, 300));
      });
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
        await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
        if (pageConfig.waitFor) {
          await locate(page, pageConfig.waitFor).waitFor({ state: 'visible', timeout });
        }
        await runActions(page, pageConfig.actions || []);
        if (pageConfig.scrollToBottom) await scrollThrough(page);
        await page.waitForTimeout(250); // 等 UI 稳定（仅用于扫描采样，不写入测试）
        const extracted = await page.evaluate(extractPageStructure, {
          maxElements,
          testIdAttrs: plan.testIdAttributes || ['data-testid', 'data-test', 'data-qa', 'data-cy'],
        });
        Object.assign(scan, extracted);
        scan.truncated = Boolean(extracted.stats?.truncated);
        try {
          const snap = await page.locator('body').ariaSnapshot({ timeout: 3000 });
          scan.ariaSnapshot = String(snap || '').slice(0, 6000);
        } catch {
          scan.ariaSnapshot = '';
        }
        scan.apiRequests = [...requests.values()].filter((r) => r.status !== 0).slice(0, 40);
        scan.consoleErrors = consoleErrors;
        if (screenshots) {
          const file = `${slugify(name)}-${viewport.name}.png`;
          await page.screenshot({ path: path.join(outDir, 'screenshots', file), fullPage: true });
          scan.screenshot = `screenshots/${file}`;
        }
        console.log(`[OK] ${name} @ ${viewport.name} → ${scan.stats.interactive} interactive, ${scan.stats.weakLocatorCount} weak, ${scan.stats.missingAccessibleNameCount} missing-name, ${scan.dialogs.length} dialog(s)`);
      } catch (err) {
        failures++;
        scan.error = String(err.message || err).split('\n')[0];
        console.error(`[FAIL] ${name} @ ${viewport.name}: ${scan.error}`);
      } finally {
        await page.close().catch(() => {});
      }
      scans.push(scan);
    }
    await context.close().catch(() => {});
  }
  await browser.close().catch(() => {});

  const result = {
    meta: {
      scannedAt: new Date().toISOString(),
      baseUrl: plan.baseUrl || '',
      browser: browserLabel,
      viewports,
      maxElements,
      scenes: scans.length,
      failures,
      tool: 'page-scanner',
    },
    scans,
  };
  fs.writeFileSync(path.join(outDir, 'page-map.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(outDir, 'page-map.md'), renderMarkdown(result), 'utf8');
  console.log(`\n已生成：${path.join(outDir, 'page-map.json')}`);
  console.log(`已生成：${path.join(outDir, 'page-map.md')}`);
  if (screenshots) console.log(`截图目录：${path.join(outDir, 'screenshots')}`);
  console.log(`汇总：${scans.length} 个场景，失败 ${failures} 个。`);
  if (failures === scans.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[FAIL] page-scanner 执行失败：', err.message || err);
  process.exitCode = 1;
});
