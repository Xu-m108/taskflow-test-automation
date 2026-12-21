# tests 目录（按需求标题分目录，API / E2E 分离）

存放**真正可执行的测试代码**与对应 **case JSON**。每个需求一个按**需求标题**命名的目录，内部严格区分 `api/` 与 `e2e/`。

## 目录规范

```text
tests/
├── <需求标题>/                              # 每个需求一个目录（按需求标题命名）
│   ├── meta.json                            # 需求元信息、模块顺序、范围/假设、优先级口径
│   ├── api/
│   │   ├── cases.json                       # 仅 API 用例（TC-API-xxx）
│   │   └── *.test.js                        # 可执行 API 测试（node:test）
│   ├── e2e/
│   │   ├── cases.json                       # 仅 E2E 用例（TC-E2E-xxx）
│   │   └── *.spec.js                        # 可执行 E2E 测试（Playwright）
│   └── README.md                            # 用例→自动化映射、运行结果、假设
├── <基线/遗留需求>/                         # 既有基线测试（保留，如 TaskFlow 基础功能）
└── support/
    └── helpers.js                           # 跨需求共享 helpers（resetData、openApp、taskRow 等）
```

规则：

- **API 与 E2E 必须分目录、分 JSON、分测试文件**：
  - `api/cases.json` 只放 `type: "API"` 的 `TC-API-xxx`；`api/*.test.js` 只放 API 测试；
  - `e2e/cases.json` 只放 `type: "E2E"` 的 `TC-E2E-xxx`；`e2e/*.spec.js` 只放 E2E 测试；
  - `api/` 下不能出现 `*.spec.js`，`e2e/` 下不能出现 `*.test.js`。
- 目录名 = 需求标题清理后的文本（去掉 `/ \ : * ? " < > |` 等非法字符、首尾空白与末尾句点，合并连续空格）；同名新需求先确认或用「标题（版本/日期）」区分，不覆盖旧目录。
- 共享 helpers 放在 `tests/support/`，不要在需求目录重复造；需求目录内的 spec 使用 `../../support/helpers.js` 引入。
- 配套目录：测试点放 `test-points/<需求标题>/`（`test-points.json`、`test-points.md`）；Xmind 放 `test-cases/<需求标题>/exports/`。

## 当前需求

| 需求目录 | API 测试 | E2E 测试 | case JSON | 说明 |
| --- | --- | --- | --- | --- |
| [`TaskFlow 基础功能/`](TaskFlow%20基础功能/) | `api/api.test.js`（9 个） | `e2e/{tasks,filters,projects,ui}.spec.js`（18 个） | 无（v1 基线遗留） | 保持原有回归测试，不随需求标题规范重建 |
| [`TaskFlow 新功能需求文档/`](TaskFlow%20新功能需求文档/README.md) | `api/features.test.js`（9 个，覆盖 37 个 API 用例） | `e2e/{planning,efficiency,advanced}.spec.js`（12 个，覆盖 53 个 E2E 用例） | `api/cases.json`（37 条 API）+ `e2e/cases.json`（53 条 E2E） | v2 新功能（R1–R10）测试与 case JSON |

> 最近验证：2026-12-21，全量 API 18 + E2E 30 passed；v2 归档见 [`docs/knowledge-base/06-archive/TaskFlow 新功能需求文档/2026-12-21-test-verification.md`](../docs/knowledge-base/06-archive/TaskFlow%20新功能需求文档/2026-12-21-test-verification.md)。

## Runner 配置

- Playwright（`playwright.config.js`）：
  - `testDir: './tests'`
  - `testMatch: '**/*.spec.js'` —— 只收集各需求 `e2e/` 下的 E2E 测试，不会把 `api/*.test.js` 当 Playwright 用例；
  - `test:e2e` 自动发现 `tests/TaskFlow 基础功能/e2e/` 与 `tests/TaskFlow 新功能需求文档/e2e/`，共 30 个用例。
  - `test:e2e:req` / `test:e2e:case`（`scripts/e2e-run.mjs`）分别用于按需求目录运行与单条用例调试，额外参数会透传给 Playwright；
  - `tests/support/helpers.js` 是共享 helpers（`resetData`、`openApp`、`reloadApp`、`taskRow`、`projectItem`、`dateOffset` 等）。
- API（`package.json`）：
  - `"test:api": "node --disable-warning=ExperimentalWarning --test tests/*/api/*.test.js"`
  - 自动覆盖所有需求目录 `api/` 下的 `*.test.js`，共 18 个用例（9 个 v1 回归 + 9 个 v2 功能）。
- 共享 helpers：`tests/support/helpers.js`（`resetData`、`openApp`、`reloadApp`、`taskRow`、`projectItem`、`dateOffset` 等）。

## 冒烟 / 回归标签

- **E2E（Playwright）**：`test('...', { tag: ['@smoke', '@regression'] }, ...)`。关键主路径同时打 `@smoke` 和 `@regression`；其余用例只打 `@regression`。
- **API（`node:test` 无原生 tag）**：测试名前缀 `[regression]`；冒烟子集用 `[smoke][regression]`。
- 当前冒烟子集：**5 个 API + 8 个 E2E**，约 11 秒；全量回归：**18 API + 30 E2E**，约 45 秒。
- 入口：

```bash
npm run test:smoke          # API 冒烟 + E2E 冒烟
npm run test:regression     # 全量回归
npm run test:api:smoke      # 仅 API 冒烟
npm run test:e2e:smoke      # 仅 E2E 冒烟
npm run test:e2e:regression # 仅 E2E 回归标签
```

- **新增 / 修改用例时必须打标签**：至少带 `@regression` / `[regression]`；判断为主路径时补 `@smoke` / `[smoke]`。
- 冒烟判定标准（四问法、判定矩阵、反模式）见 [smoke-criteria.md](../skills/test-code-generator/references/smoke-criteria.md)。

## 运行与校验

```bash
cd todo-system
npm run test:api    # API 测试：18 passed
npm run test:e2e    # E2E 测试：30 passed（Playwright）

# 按需求运行 E2E（关键字模糊匹配需求目录名，需唯一命中）
npm run test:e2e:req -- "新功能"
npm run test:e2e:req -- "TaskFlow 基础功能"
# 等价写法：直接传需求下的 e2e 目录（路径含空格需加引号）
npx playwright test "tests/TaskFlow 新功能需求文档/e2e"

# 运行 / 调试单条用例（额外参数透传给 Playwright）
npx playwright test --list                 # 先看完整用例名与行号
npm run test:e2e:case -- "提醒中心"         # 按用例名匹配（-g）
npm run test:e2e:case -- "tests/TaskFlow 新功能需求文档/e2e/advanced.spec.js:25"
npm run test:e2e:case -- "提醒中心" --headed
npm run test:e2e:case -- "提醒中心" --debug
npm run test:e2e:ui                        # UI 模式可视化调试

npm test            # API + E2E

# 结构校验（按需求目录、API/E2E 分离、case JSON 纯净、测试文件存在）
python3 skills/test-code-generator/scripts/check_tests_layout.py --root .
# 新生成的需求目录可加 --strict-cases 强制要求 api/cases.json 与 e2e/cases.json
```

## 新增需求测试

使用 `test-code-generator` Skill（`skills/test-code-generator/`）：

0. 写 E2E 前需要摸清页面结构时，可用独立的 `page-scanner` Skill（`skills/page-scanner/`）扫描测试环境页面，输出 `page-scans/<范围>/{page-map.json,page-map.md,screenshots/}` 与人工 notes；扫描不替代测试点审查与测试代码编写；
1. 按需求标题执行 `scripts/init_tests_dir.py` 初始化 `tests/<需求标题>/`、`test-points/<需求标题>/`、`test-cases/<需求标题>/exports/`；
2. 写 `meta.json`、`test-points/test-points.json`、`api/cases.json`（仅 API）、`e2e/cases.json`（仅 E2E）；
3. 按 `api/cases.json` 写 `api/*.test.js`、按 `e2e/cases.json` 写 `e2e/*.spec.js`（测试名建议带 `[TC-API-xxx]` / `[TC-E2E-xxx]`）；E2E 打 `{ tag: ['@smoke', '@regression'] }` 或 `{ tag: '@regression' }`，API 用 `[regression]` / `[smoke][regression]` 名称前缀；
4. 运行 `check_tests_layout.py --strict-cases`、`npm run test:smoke`、`npm run test:regression`；
5. 如需 Xmind：`test-case-xmind` Skill 使用 `--tests-dir "tests/<需求标题>"` 读取拆分 JSON 生成。
