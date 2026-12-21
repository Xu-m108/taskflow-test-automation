---
name: Test Code Generator
description: 根据需求文档、技术文档、接口文档或已确认的测试点/测试用例，生成 tests 目录下的真实测试内容：按需求标题分目录，API 与 E2E 分离（tests/<需求标题>/api/cases.json + *.test.js、e2e/cases.json + *.spec.js，另含 meta.json、README.md），同步更新 Runner 配置、运行校验与测试，并产出自测结果。当用户要求“生成 tests / 写 API 或 E2E 测试代码 / 按需求生成自动化测试 / 根据 case json 生成测试”时使用。
---

# tests 目录测试代码生成（按需求分目录，API/E2E 分离）

把需求 / 技术 / 接口文档（或已确认的测试点 / 用例 JSON）变成 **`tests/` 下可执行的测试代码与用例 JSON**。每个需求一个独立目录，API 与 E2E 严格分目录、分 JSON、分测试文件。

## 核心规则（必须遵守）

1. **按需求标题建目录**：收到需求后，先在 `tests/`、`test-points/`、`test-cases/` 下创建同名需求文件夹；当前需求的所有内容只放在对应文件夹中。
2. **API / E2E 严格分离**：
   - API：`tests/<需求标题>/api/cases.json`（仅 `TC-API-xxx`）+ `api/*.test.js`
   - E2E：`tests/<需求标题>/e2e/cases.json`（仅 `TC-E2E-xxx`）+ `e2e/*.spec.js`
   - 不允许把 API 与 E2E 用例混在同一个 JSON 或同一个目录里。
3. **每个需求目录包含**：
   ```text
   tests/<需求标题>/
   ├── meta.json          # 需求元信息、模块顺序、范围/假设、优先级口径
   ├── api/
   │   ├── cases.json     # 仅 API 用例
   │   └── *.test.js      # 可执行 API 测试
   ├── e2e/
   │   ├── cases.json     # 仅 E2E 用例
   │   └── *.spec.js      # 可执行 E2E 测试
   └── README.md          # 用例 → 自动化映射、运行结果、假设与待确认
   ```
   配套：测试点在 `test-points/<需求标题>/`（`test-points.json`、`test-points.md`）；Xmind 在 `test-cases/<需求标题>/exports/`。
4. **测试点先在会话中审查**（默认 Gate）：先用 Markdown 表格把测试点发到会话，等用户确认后再落 JSON 与测试代码；若用户明确说“先生成测试/直接生成”，可继续，但交付时附测试点草稿与待确认项。
5. **用例 JSON 与测试代码必须对应**：每条 case 都要有测试覆盖；测试名建议带用例编号前缀（如 `[TC-API-001]` / `[TC-E2E-001]`），并在 `tests/<需求标题>/README.md` 写清映射；`api/cases.json` 与 `e2e/cases.json` 的 `requirementTitle` 与 `meta.json` 一致。
6. **必须打冒烟 / 回归标签**：新增测试默认带 `@regression`；关键主路径同时带 `@smoke`。Playwright 用 `test('...', { tag: ['@smoke', '@regression'] }, ...)` 或 `{ tag: '@regression' }`；`node:test` 无原生 tag，用测试名前缀 `[regression]` / `[smoke][regression]`。沿用项目的 `npm run test:smoke` / `npm run test:regression` 入口，不要另起一套标签体系。
7. **遵循项目现有测试栈与约定**：先读项目 `package.json`、`playwright.config.*`、现有 `tests/`、helpers/fixtures，沿用框架、数据隔离、命名风格；不要另起一套并行框架。
8. **必须真实运行验证**：完成后运行结构校验（`check_tests_layout.py`）与实际测试（API + E2E）；测试失败要修复到通过（或明确报告阻塞原因），不能只写不跑。

## 冒烟 / 回归判定（生成测试时必做）

新增测试默认带 `@regression`；只有**关键主路径**才同时带 `@smoke`。用四问法判断：

1. 失败会阻断用户完成核心任务吗？
2. 会造成数据损坏、安全问题或阻断发布吗？
3. 大多数用户高频使用吗？
4. 稳定、快、不依赖外部环境吗？

规则：`（1 或 2）且 3 且 4` → `@smoke`；其余 → `@regression`。低频灾难性场景（备份恢复、迁移）放回归必跑或 `@critical`，不要塞进冒烟。

快速判断：**不用它，用户今天完不成事 → 冒烟；用它但只影响体验、边界或异常 → 回归。**

约束：冒烟占 10%–25%（小型项目可到 30%）、约 10–15 秒、无 flaky；边界、异常、移动端、性能、视觉不进冒烟。完整矩阵、TaskFlow 示例与反模式见 `references/smoke-criteria.md`。

## 输入与前置确认

- 输入：需求 / 技术 / 接口文档（在线链接 / 文件 / 粘贴），或已确认的测试点 / 用例 JSON。
- 先读项目现有测试约定：
  - `package.json` 的 `scripts`（`test:api` / `test:e2e` / `test`）；
  - `playwright.config.*`（`testDir`、`testMatch`、`baseURL`、`webServer`、workers、trace/screenshot）；
  - 现有测试目录（基线测试、共享 helpers/fixtures、API 测试如何启动服务/数据库）。
- 文档歧义/待确认项：写入 `meta.assumptions`（Q1…Qn 暂用文档建议方案；接口未定写“建议接口名，以研发设计为准”）；不静默猜测。

## 需求目录规范

以**需求标题**命名（优先 `meta.requirementTitle`，其次 `meta.docTitle`；清理 `/ \ : * ? " < > |` 等路径非法字符、首尾空白/末尾句点，合并连续空格）：

```text
tests/<需求标题>/                       # 本 Skill 主战场
├── meta.json
├── api/{cases.json, *.test.js}
├── e2e/{cases.json, *.spec.js}
└── README.md

test-points/<需求标题>/                 # 测试点（会话审查 / 回链）
├── test-points.json
└── test-points.md

test-cases/<需求标题>/                  # Xmind 产物（可选，由 test-case-xmind 生成）
├── README.md
└── exports/<需求标题>-测试用例.xmind
```

- 同名需求已存在且内容不同（新版本 / 另一个需求）：先向用户确认，或用「标题（版本/日期）」区分，不覆盖旧目录。
- 基线/遗留测试目录（如 `tests/TaskFlow 基础功能/`）保持不动；新需求统一放在 `tests/<需求标题>/`。
- `tests/support/` 放跨需求共享 helpers/fixtures；不要在每个需求目录重复造一份 helper。

## 工作流程

### 第 1 步：读取文档、范围与假设

- 完整读取需求/技术/接口文档（含元信息、全局规则、验收标准、非功能要求、待确认问题、版本记录、探索池/非目标）。
- 在线文档需登录时用可用浏览器会话；嵌入表格为 canvas 时滚动加载 + 截图或请用户粘贴。
- 整理范围与假设：覆盖 / 不包含、Q1…Qn 暂用方案、接口未定、回归影响（既有测试是否受影响）。

### 第 2 步：测试点设计与会话审查（默认 Gate）

按模块输出测试点草稿（Markdown）：`编号 | 模块 | 测试点（验证预期） | 优先级 | 建议类型（API/E2E/API+E2E） | 来源`。

- 默认等用户确认 / 修改后再写 JSON 与测试代码。
- 用户明确要求直接生成时：可跳过等待，交付时附测试点草稿并标注“待审查”。
- `layer` 为建议类型；API/E2E 的分工按 `references/test-design.md`。

### 第 3 步：初始化需求目录

```bash
python3 <skill_dir>/scripts/init_tests_dir.py \
  --title "<需求标题>" --root <项目根目录> \
  --doc-title "<文档标题>" --version "V1.0" --doc-date "YYYY-MM-DD" \
  --author "<作者>" --status "待评审" --url "<文档链接>"
```

- 创建 `tests/<需求标题>/{meta.json,api/cases.json,e2e/cases.json,README.md}`、`test-points/<需求标题>/test-points.json`、`test-cases/<需求标题>/exports/`；
- 已存在同名 JSON 时默认报错不覆盖（确认后才 `--force`，会重置骨架）。

### 第 4 步：写入 meta / 测试点 / API 与 E2E 用例 JSON

文件与字段规范见 `references/tests-layout.md`；模板见 `templates/`。

1. `tests/<需求标题>/meta.json`：先填 `modules`（有序，`name` 与后续 `module` 完全一致），再填 `sceneTags`、`priorityRule`、`scope`、`outOfScope`、`assumptions`、`xmindName` 等。
2. `test-points/<需求标题>/test-points.json`：`{ requirementTitle, testPoints: [{ id, module, point, priority, layer, source }] }`；编号 `TP-<大写模块代码>-NN`（如 `TP-GL-01`、`TP-R1-01`）。
3. `tests/<需求标题>/api/cases.json`：`{ requirementTitle, type: "API", cases: [...] }`；仅 API 用例 `TC-API-001…`，`detail: { interface, request, expected }`。
4. `tests/<需求标题>/e2e/cases.json`：`{ requirementTitle, type: "E2E", cases: [...] }`；仅 E2E 用例 `TC-E2E-001…`，`detail: { precondition, steps, expected }`。
5. 必填字段：`id`、`type`、`module`、`title`、`priority`（P0/P1/P2）、`scene`、`tps`（≥1）、`detail`；每个测试点至少被一条用例引用，未覆盖内容写进 `meta.assumptions` 或范围说明。

用例设计要点：

- **API 用例**：字段校验、边界、错误码/错误格式（code/message/fields）、排序/筛选/统计口径、数据状态（落库/修改/回滚）、事务/幂等/并发/原子性、迁移、导入校验、安全输入；接口未定写“建议写法，以研发设计为准”。
- **E2E 用例**：核心用户旅程、前端联动、空/错/载状态、刷新持久化、键盘/可访问性、响应式；只保留高价值路径，不把字段边界/协议错误堆进 E2E。
- 预期结果具体可断言；每个用例聚焦一个清晰场景或紧密相关的旅程。
- 优先级默认对齐功能优先级：全局规则 / P0 功能主路径与关键校验 / 既有回归 → P0；P0 次要场景 / P1 功能 / 性能基线 → P1；P2 功能 / 兼容性 / 可访问性 → P2；避免 P0 泛滥。

### 第 5 步：生成可执行的 API 与 E2E 测试代码

先读项目现有测试代码，复用其模式（`references/code-patterns.md` 有 TaskFlow 参考模板）：

**API 测试（`tests/<需求标题>/api/*.test.js`）**：

- 使用项目现有 API 测试框架（TaskFlow：`node:test` + `node:assert/strict` + `fetch`，每个测试启动 `openDatabase(':memory:')` + `createApp({ db })` 随机端口服务）；
- 一个 API 测试文件可按模块/功能分组（`test.describe` 或注释分组），测试名带 `[TC-API-xxx]`；
- 覆盖成功、字段校验失败、边界、冲突/不存在、事务回滚、幂等/重试；
- 数据隔离：独立内存库/测试数据库/清理，不依赖执行顺序；不访问生产数据。

**E2E 测试（`tests/<需求标题>/e2e/*.spec.js`）**：

- 使用 Playwright（或项目既有 E2E 框架）与项目共享 helpers：
  - TaskFlow：从 `../../support/helpers.js` 导入 `resetData`、`openApp`、`reloadApp`、`taskRow` 等；
  - `test.beforeEach` 中 `resetData(request)` + `openApp(page)`；
- 测试名带 `[TC-E2E-xxx]`；按模块拆分多个 `*.spec.js`，不要一个巨型文件；
- 通过用户可见角色/标签/文本定位（或公司项目的 testid 契约）；禁止 XPath、长 CSS 链、`nth-index` 业务对象；
- 预期覆盖 UI 状态 + 关键数据落库/刷新持久化（必要时调用 API 核对）；
- 不写固定 `waitForTimeout`；用自动等待/Web-first 断言；涉及日期用相对日期或可控时钟；动画/Toast 注意等待稳定状态。

**更新 Runner 配置与脚本**（如果新增目录结构后尚未适配）：

- TaskFlow 约定（已配置，可参考）：
  - `playwright.config.js`：`testDir: './tests'`、`testMatch: '**/*.spec.js'`（避免把 `api/*.test.js` 收进 Playwright）；
  - `package.json`：`"test:api": "node --disable-warning=ExperimentalWarning --test tests/*/api/*.test.js"`；`test:e2e` 为 `playwright test`；
  - 共享 helpers 位置：`tests/support/helpers.js`；E2E 需求目录下的 spec 用 `../../support/helpers.js` 引入；API 测试用 `../../../server/...` 引入服务端模块（因多了一层需求目录）。
- 其他技术栈：按项目实际 runner 更新配置（如 jest/vitest/cypress 等），确保 “API 测试脚本只收 API、E2E 配置只收各需求 e2e/ 下的 spec”；如果项目尚无 E2E/API 配置，先搭最小配置并写入需求 README。

### 第 6 步：校验、运行与修复

```bash
# 目录与 JSON 契约校验
python3 <skill_dir>/scripts/check_tests_layout.py --root <项目根目录>
# 新生成的需求目录应带 --strict-cases（要求 cases.json）

# 实际运行
cd <项目根目录>
npm run test:api
npm run test:e2e
```

- `check_tests_layout.py` 校验：需求目录必须有 `api/` 与 `e2e/` 且分别有 `*.test.js` / `*.spec.js`；`api/cases.json` 仅 API、`e2e/cases.json` 仅 E2E；case JSON 字段、编号、模块、测试点回链；如 `meta.json`/`test-points.json` 存在则校验一致性；`tests/support/` 等共享目录不误报。
- 测试失败：区分产品缺陷 / 测试代码错误 / 环境问题 / 需求歧义；修复测试代码或按约定报告缺陷；不要用跳过、删除断言、固定 sleep 或放宽预期来“变绿”。
- 重复运行 `--repeat-each=2` 检查不稳定用例（如适用）。
- 若修改了既有测试或基线目录，确认既有回归不破坏。

### 第 7 步：交付

最终回复包含：

- **tests 目录产物**：`tests/<需求标题>/api/{cases.json, *.test.js}`、`e2e/{cases.json, *.spec.js}`、`meta.json`、`README.md`；
- **配套产物**：`test-points/<需求标题>/{test-points.json,test-points.md}`；可选 `test-cases/<需求标题>/exports/<需求标题>-测试用例.xmind`；
- **覆盖映射**：用例数（API / E2E / P0/P1/P2）与测试文件映射；哪些用例自动化、哪些未覆盖/手工；
- **运行结果**：`check_tests_layout.py` `[OK]`、API 测试 passed、E2E 测试 passed（含耗时/worker 说明）；
- **范围、假设与待确认**：Q1…Qn 暂用方案、接口未定、回归影响、既有测试是否修改；
- **下一步**：请用户审查测试点/用例/测试代码；如需 Xmind，使用 `test-case-xmind` Skill（`--tests-dir "tests/<需求标题>"`）。

## 常见坑与处理

- **API/E2E 混放**：`api/cases.json` 只能有 `TC-API-*`、`e2e/cases.json` 只能有 `TC-E2E-*`；测试文件同理（`api/*.test.js` vs `e2e/*.spec.js`）。
- **Playwright 把 API 测试也收集了**：`testDir` 指向 `./tests` 时务必设 `testMatch: '**/*.spec.js'`，否则 `*.test.js` 可能被误匹配。
- **移动目录后 import 深度错了**：API 测试在 `tests/<需求>/api/` 下，引服务端用 `../../../server/...`；E2E 引共享 helpers 用 `../../support/helpers.js`；先读现有测试的实际路径再生成。
- **没更新 `test:api` 脚本**：只跑旧文件会漏掉新需求的 API 测试；确保脚本覆盖 `tests/*/api/*.test.js` 或显式包含新文件。
- **没写 case JSON 或没回链**：测试代码与 `cases.json` 脱节，无法追溯；每个需求必须有 `api/cases.json`、`e2e/cases.json`，每条用例至少在测试或 README 映射中出现。
- **照搬 TaskFlow 到别的系统**：TaskFlow 的 `:memory:` SQLite、`resetData`、`helpers.js`、Chrome channel 是样例；其他系统要按实际数据库/登录/外部依赖/组件库替换（参考 `test-case-xmind/references/test-design.md` 的分层原则与 `tests-layout.md` 的适配建议）。
- **测试不稳定**：不要用 `waitForTimeout` 掩盖；先看 trace/screenshot 定位是竞态、动画、数据依赖还是环境。
- **目录名冲突/覆盖旧需求**：同名新需求先确认或用「标题（版本/日期）」；不要直接覆盖历史需求目录。

## 参考、模板与脚本（相对本目录）

- `references/workflow.md`：端到端流程、审查 Gate、目录初始化、写入 JSON、测试实现、校验与交付模板
- `references/tests-layout.md`：tests 目录规范、`meta.json` / `test-points.json` / `api/cases.json` / `e2e/cases.json` 字段与示例、Runner 配置、目录校验脚本说明
- `references/code-patterns.md`：TaskFlow 的 API 测试与 Playwright E2E 参考写法、命名/映射、数据隔离、迁移到其他系统的注意点
- `references/test-design.md`：测试点设计方法、API vs E2E 分层、常见场景库、评审清单
- `templates/api-test.template.js`、`templates/e2e-spec.template.js`、`templates/api-cases.template.json`、`templates/e2e-cases.template.json`、`templates/meta.template.json`、`templates/requirement-README.template.md`
- `scripts/init_tests_dir.py`：按需求标题初始化目录与 JSON 骨架
- `scripts/check_tests_layout.py`：校验 tests 目录结构、case JSON 类型纯净、测试文件存在与测试点回链

> 配套 Skill：`test-case-xmind`（读取 `tests/<需求标题>/` 的拆分 JSON 生成 Xmind 测试用例与 `test-points/<需求标题>/test-points.md`）：
> `python3 <test-case-xmind-dir>/scripts/generate_test_cases.py --tests-dir "tests/<需求标题>" --test-points-json "test-points/<需求标题>/test-points.json" --test-points-md "test-points/<需求标题>/test-points.md"`
>
> 下游 Skill：`test-knowledge-archive`（测试验证完成后归档验证结果、回写需求 README / tests README / 知识库并校验归档完整性）。
