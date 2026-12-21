# tests 内容生成流程与交付模板

## 0. 端到端流程

```text
需求 / 技术 / 接口文档（或已确认的测试点/用例 JSON）
  → ① 读取文档 + 项目现有测试约定（package.json、playwright.config、tests/、helpers/fixtures）
  → ② 声明范围与假设（Q1…Qn 暂用方案、接口未定、回归影响）
  → ③ 设计测试点 → 会话内 Markdown 表格审查（默认 Gate：等用户确认；用户明确要求直接生成时附草稿并继续）
  → ④ 按需求标题初始化目录（tests/、test-points/、test-cases/ 同名文件夹）
  → ⑤ 写 JSON：tests/<需求标题>/meta.json、test-points/<需求标题>/test-points.json、
       tests/<需求标题>/api/cases.json（仅 API）、tests/<需求标题>/e2e/cases.json（仅 E2E）
  → ⑥ 写可执行测试：api/*.test.js（API）、e2e/*.spec.js（E2E），同步更新 runner 配置/脚本
  → ⑦ 校验 tests 目录（check_tests_layout.py）→ 运行 test:api 与 test:e2e → 修复
  → ⑧ 交付：产物路径、用例/测试映射、运行结果、假设与待确认
  → ⑨ 可选：用 test-case-xmind Skill 读取 tests/<需求标题>/ JSON 生成 Xmind
```

## 1. 读取文档与项目现状

### 文档

- 元信息（标题、版本、日期、作者、状态）；背景、目标、非目标；全局规则；每个功能的规则与验收标准；非功能要求；待确认问题与建议方案；版本记录；探索池/暂不排期。
- 在线文档需登录时用可用浏览器会话；嵌入表格为 canvas 时滚动加载 + 截图或请用户导出/粘贴；不读完不开始生成。

### 项目现有测试约定（必须先看）

| 要读的文件 | 关注点 |
| --- | --- |
| `package.json` | `scripts`：`test:api` / `test:e2e` / `test`；包管理器与依赖 |
| `playwright.config.*` | `testDir`、`testMatch`、`baseURL`、`webServer`、workers、timeout、trace/screenshot、浏览器 channel |
| 现有 `tests/` | 目录结构（需求目录/基线目录/support）；API 测试如何启服务与数据库；E2E 如何 `resetData`/`openApp` |
| 共享 helpers/fixtures | 定位函数、日期工具、认证/storageState、API 客户端；能复用就不重复造 |
| 服务端入口 / 测试专用配置 | 内存库或测试数据库、`NODE_ENV=test`、健康检查 `/api/health`、迁移/种子 |

## 2. 范围与假设

- 覆盖范围：哪些模块/功能（P0/P1/P2）、是否包含非功能；
- 不包含：探索池、非目标、明确不做项；
- 待确认问题：Q1…Qn 暂用假设（优先文档“建议方案”）；
- 接口未定：用例里的接口名/参数写“建议写法，以研发设计为准”；
- 回归影响：需求改变既有交互/接口/测试的清单（例如删除确认改为撤销，需要更新既有 E2E 与测试点）。

## 3. 会话内测试点审查（默认 Gate）

按模块输出 Markdown 测试点表格：`编号 | 模块 | 测试点（验证预期） | 优先级 | 建议类型（API / E2E / API+E2E） | 来源`。

- **默认**：等待用户确认 / 修改后再写 JSON 与测试代码。
- **用户明确要求直接生成测试**：可跳过等待，但交付时附测试点草稿并注明“测试点待审查”，同时列出假设与待确认项。
- 测试点不生成 Xmind；Xmind 只放测试用例（由 `test-case-xmind` 生成）。

## 4. 初始化需求目录

```bash
python3 <skill_dir>/scripts/init_tests_dir.py \
  --title "<需求标题>" --root <项目根目录> \
  --doc-title "<文档标题>" --version "V1.0" --doc-date "YYYY-MM-DD" \
  --author "<作者>" --status "待评审" --url "<文档链接>"
```

- 目录名 = 需求标题清理后的文本（去掉 `/ \ : * ? " < > |`、首尾空白与末尾句点，合并连续空格）。
- 已存在同名 JSON 且内容可能不同：脚本默认报错；确认后才 `--force`（会重置骨架）。
- 同名需求不同版本：先确认或用「标题（版本/日期）」区分，不覆盖旧目录。

## 5. JSON 编写（写入 `tests/<需求标题>/` 与 `test-points/<需求标题>/`）

### 顺序

1. `tests/<需求标题>/meta.json`：先确定 `modules` 顺序（`name` 与后续用例/测试点 `module` 完全一致）；填 `scope`、`outOfScope`、`assumptions`、`priorityRule`、`sceneTags`、`xmindName`。
2. `test-points/<需求标题>/test-points.json`：`{ requirementTitle, testPoints: [...] }`；测试点编号 `TP-<大写模块代码>-NN`，写清可验证预期、优先级、建议类型 `layer`、来源。
3. `tests/<需求标题>/api/cases.json`：`{ requirementTitle, type: "API", cases: [...] }`，只放 API 用例 `TC-API-001…`，`detail: { interface, request, expected }`。
4. `tests/<需求标题>/e2e/cases.json`：`{ requirementTitle, type: "E2E", cases: [...] }`，只放 E2E 用例 `TC-E2E-001…`，`detail: { precondition, steps, expected }`。
5. 每个测试点至少被一条用例 `tps` 引用；未覆盖内容不要放进 `testPoints`；字段示例见 `tests-layout.md`。

### API vs E2E 分工

- API：字段校验、边界、错误码/错误格式、排序/筛选/统计口径、数据状态（落库/修改/回滚）、事务/幂等/并发/原子性、迁移、导入校验、安全输入；
- E2E：核心用户旅程、前端联动（弹窗/Toast/空状态/徽标/统计/进度）、刷新持久化、键盘/可访问性、响应式；
- 不把字段边界/协议错误堆进 E2E；不把弹窗/拖拽等纯前端交互硬塞进 API 测试。

### 优先级

全局规则、P0 功能主路径与关键校验、既有核心回归 → **P0**；P0 次要场景、P1 功能、性能基线 → **P1**；P2 功能、兼容性、可访问性 → **P2**。自定义写 `meta.priorityRule`；避免 P0 占比过高。

## 6. 测试代码实现

### 目录与命名

```text
tests/<需求标题>/
├── meta.json
├── api/
│   ├── cases.json          # 仅 API 用例
│   ├── planning.test.js    # 可执行 API 测试（按模块/功能拆分）
│   └── ...
├── e2e/
│   ├── cases.json          # 仅 E2E 用例
│   ├── planning.spec.js    # 可执行 E2E 测试（按模块拆分）
│   └── ...
└── README.md
```

- 测试名建议带用例编号前缀：`[TC-API-001] ...`、`[TC-E2E-001] ...`；在 README 维护「用例 → 测试文件/测试名」映射（或把映射写进用例 JSON 的自定义字段，但不要破坏必填字段规则）。
- 沿用项目现有框架/helpers/fixtures；不要在需求目录里复制一份 helper。

### Runner 配置与脚本（TaskFlow 参考）

- `playwright.config.js`：
  - `testDir: './tests'`、`testMatch: '**/*.spec.js'`（避免把 `api/*.test.js` 收进 Playwright）；
  - 真实 `webServer`、`reuseExistingServer: false`、`trace: 'retain-on-failure'`、`screenshot: 'only-on-failure'`、CI 时 `retries: 1`。
- `package.json`：
  - `"test:api": "node --disable-warning=ExperimentalWarning --test tests/*/api/*.test.js"`
  - `"test:e2e": "playwright test"`
- 需求目录深度比原来多一层：
  - API 测试引用服务端：`../../../server/db.js`、`../../../server/app.js`；
  - E2E spec 引用共享 helper：`../../support/helpers.js`（例如 `resetData`、`openApp`、`reloadApp`、`taskRow`、`dateOffset`）。
- 其他技术栈：按项目实际 runner 配置（jest/vitest/cypress 等）确保 API 测试脚本只收 API、E2E 配置只收各需求 `e2e/` 下的 spec；没有现成配置时先搭最小可用配置并写入需求 README。

### 数据隔离与稳定性

- API 测试：每个测试独立内存库/测试库 + 随机端口；`t.after` 关闭 server 与 db；不依赖执行顺序；不访问生产数据。
- E2E 测试：通过 API 造数/清理（`resetData`），`beforeEach` 重置 + `openApp`；每个用例独立；串行或按 worker 隔离 DB/端口。
- 无固定 `waitForTimeout`；用自动等待 + Web-first 断言；日期用相对日期/可控时钟；动画/Toast 等状态稳定后再断言；禁止 XPath / 长 CSS 链 / `nth-child` 定位业务对象。

## 7. 校验与运行

```bash
# 目录与 JSON 契约校验（新需求应带 --strict-cases）
python3 <skill_dir>/scripts/check_tests_layout.py --root <项目根目录> --strict-cases

# 运行真实测试
cd <项目根目录>
npm run test:api
npm run test:e2e
# 可选：npx playwright test --repeat-each=2 检查不稳定用例
```

- 校验失败先修目录/case JSON；测试失败区分产品缺陷 / 测试代码错误 / 环境问题 / 需求歧义，不允许用 skip、删除断言、固定 sleep 或放宽预期来“变绿”。
- 若改了既有基线目录/测试，确认回归通过并说明原因。

## 8. 交付模板

```markdown
已按需求《需求标题》生成/更新 tests 内容（来源：《文档名》版本 / 日期 / 状态）。

## tests 目录产物
- `tests/<需求标题>/meta.json`
- `tests/<需求标题>/api/cases.json`（仅 API 用例）+ `api/*.test.js`（API 测试）
- `tests/<需求标题>/e2e/cases.json`（仅 E2E 用例）+ `e2e/*.spec.js`（E2E 测试）
- `tests/<需求标题>/README.md`
- 配套：`test-points/<需求标题>/{test-points.json,test-points.md}`、可选 Xmind `test-cases/<需求标题>/exports/<需求标题>-测试用例.xmind`

## 覆盖与映射
- 测试点 N 个；API 用例 n1（P0/P1/P2）→ API 测试文件/测试数；E2E 用例 n2（P0/P1/P2）→ E2E 测试文件/测试数
- 未自动化/手工项与原因

## 校验与运行结果
- `check_tests_layout.py --strict-cases`：通过
- `npm run test:api`：X passed
- `npm run test:e2e`：Y passed
- 既有基线回归：通过 / 未修改 / 修改说明

## 范围、假设与待确认
- 覆盖 / 不包含（探索池等）
- Q1…Qn 暂用假设；接口未定说明；回归影响

## 下一步
- 请审查测试点、case JSON 与测试代码；如需 Xmind：test-case-xmind Skill（--tests-dir "tests/<需求标题>"）
```

## 9. 迭代约定

- 修改需求：只改 `tests/<需求标题>/` 内的 JSON/测试文件与 `test-points/<需求标题>/`；重跑校验与测试；需要时重生成 Xmind。
- 新增用例/测试点编号顺延，不复用旧编号；删除测试点先处理其关联用例与测试。
- 需求变更（范围/优先级/Q 结论）：更新 `meta.assumptions`、受影响用例/测试，并重新运行验证。
