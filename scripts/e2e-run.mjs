#!/usr/bin/env node
/**
 * E2E 运行快捷入口：
 *   node scripts/e2e-run.mjs req <需求关键字> [playwright 参数...]
 *   node scripts/e2e-run.mjs case <用例名 | 文件:行号> [playwright 参数...]
 *
 * 也可以直接通过 npm scripts 调用：
 *   npm run test:e2e:req -- "新功能"
 *   npm run test:e2e:case -- "提醒中心" --headed
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TESTS_DIR = path.join(ROOT, 'tests');
const PLAYWRIGHT_BIN = path.join(
  ROOT,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'playwright.cmd' : 'playwright',
);

function usage() {
  console.log(`用法：
  npm run test:e2e:req -- <需求关键字> [playwright 参数...]
  npm run test:e2e:case -- <用例名 | 文件:行号> [playwright 参数...]

示例：
  npm run test:e2e:req -- "新功能"
  npm run test:e2e:req -- "TaskFlow 基础功能" --headed
  npm run test:e2e:case -- "提醒中心"
  npm run test:e2e:case -- "tests/TaskFlow 新功能需求文档/e2e/advanced.spec.js:25" --debug
  npm run test:e2e:case -- "提醒中心" --list`);
}

function listRequirements() {
  return readdirSync(TESTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'support')
    .map((entry) => entry.name)
    .filter((name) => {
      const e2eDir = path.join(TESTS_DIR, name, 'e2e');
      return (
        existsSync(e2eDir) &&
        statSync(e2eDir).isDirectory() &&
        readdirSync(e2eDir).some((file) => file.endsWith('.spec.js'))
      );
    });
}

function runPlaywright(args) {
  if (!existsSync(PLAYWRIGHT_BIN)) {
    console.error('未找到本地 Playwright，请先在 todo-system 目录执行 npm install。');
    process.exit(1);
  }
  const result = spawnSync(PLAYWRIGHT_BIN, ['test', ...args], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

const [mode, query, ...rest] = process.argv.slice(2);

if (!mode || ['-h', '--help', 'help'].includes(mode)) {
  usage();
  process.exit(0);
}

if (mode === 'req') {
  if (!query) {
    console.error('请提供需求关键字。');
    usage();
    process.exit(1);
  }
  const requirements = listRequirements();
  const needle = query.toLowerCase();
  const exact = requirements.filter((name) => name.toLowerCase() === needle);
  const matches =
    exact.length === 1
      ? exact
      : requirements.filter((name) => name.toLowerCase().includes(needle));

  if (matches.length === 0) {
    console.error(`未找到匹配「${query}」的需求目录。可选需求：`);
    for (const name of requirements) console.error(`  - ${name}`);
    process.exit(1);
  }
  if (matches.length > 1) {
    console.error(`「${query}」匹配到多个需求，请输入更完整的名称：`);
    for (const name of matches) console.error(`  - ${name}`);
    process.exit(1);
  }

  const requirement = matches[0];
  console.log(`▶ 需求：${requirement}（tests/${requirement}/e2e）\n`);
  runPlaywright([`tests/${requirement}/e2e`, ...rest]);
}

if (mode === 'case') {
  if (!query) {
    console.error('请提供用例名或其正则，或「spec 文件路径[:行号]」。');
    usage();
    process.exit(1);
  }
  if (/\.spec\.js(:\d+)?$/.test(query)) {
    console.log(`▶ 用例文件：${query}\n`);
    runPlaywright([query, ...rest]);
  } else {
    console.log(`▶ 用例名匹配：${query}\n`);
    runPlaywright(['-g', query, ...rest]);
  }
}

console.error(`未知模式：${mode}`);
usage();
process.exit(1);
