# tests 目录结构、case JSON 字段与 Runner 配置

## 1. 目录规范（按需求标题分目录，API/E2E 分离）

```text
<project>/
├── tests/
│   ├── <需求标题>/                         # 每个需求一个目录（按需求标题命名）
│   │   ├── meta.json                       # 需求元信息、模块顺序、范围/假设、优先级口径
│   │   ├── api/
│   │   │   ├── cases.json                  # 仅 API 用例（TC-API-xxx）
│   │   │   └── *.test.js                   # 可执行 API 测试
│   │   ├── e2e/
│   │   │   ├── cases.json                  # 仅 E2E 用例（TC-E2E-xxx）
│   │   │   └── *.spec.js                   # 可执行 E2E 测试
│   │   └── README.md                       # 用例 → 自动化映射、运行结果、假设
│   ├── <基线/遗留需求>/                    # 例如 tests/TaskFlow 基础功能/（保持不动）
│   └── support/                            # 跨需求共享 helpers/fixtures（如 helpers.js）
├── test-points/<需求标题>/                 # 测试点文档（会话审查 / 回链）
│   ├── test-points.json
│   └── test-points.md
└── test-cases/<需求标题>/                  # Xmind 产物（可选）
    ├── README.md
    └── exports/<需求标题>-测试用例.xmind
```

- 目录名 = 需求标题清理后的文本：去掉 `/ \ : * ? " < > |` 等非法字符、首尾空白与末尾句点，合并连续空格；例如 `TaskFlow 新功能需求文档`。
- 同名新需求先确认，或用「标题（版本/日期）」区分，不覆盖旧目录。
- **API 与 E2E 必须分目录、分 JSON、分测试文件**：
  - `api/cases.json` 只放 `type: "API"` 的 `TC-API-xxx`；`api/*.test.js` 只放 API 测试；
  - `e2e/cases.json` 只放 `type: "E2E"` 的 `TC-E2E-xxx`；`e2e/*.spec.js` 只放 E2E 测试；
  - 不允许 `api/` 下出现 `*.spec.js` 或 `e2e/` 下出现 `*.test.js`。
- 当前示例：`tests/TaskFlow 新功能需求文档/`（API 37 用例 / E2E 53 用例）与基线 `tests/TaskFlow 基础功能/`（v1 回归，无 cases.json 遗留）。

## 2. `tests/<需求标题>/meta.json`

```json
{
  "requirementTitle": "TaskFlow 新功能需求文档",
  "requirementId": "taskflow-new-features",
  "xmindName": "TaskFlow 新功能需求文档-测试用例.xmind",
  "docTitle": "TaskFlow 新功能需求文档",
  "version": "V1.0",
  "docDate": "2026-12-18",
  "author": "个人项目",
  "status": "待评审",
  "url": "https://example.com/doc",
  "modules": [
    { "key": "GL", "name": "全局规则" },
    { "key": "R1", "name": "R1 智能日期视图" }
  ],
  "sceneTags": ["正向", "异常", "边界", "体验", "兼容"],
  "priorityRule": "全局规则、P0 功能主路径/关键校验与回归为 P0；P0 次要场景、P1 功能与性能为 P1；P2 功能、兼容性与可访问性为 P2",
  "scope": "覆盖的需求范围",
  "outOfScope": "不包含/暂不排期的内容（探索池、非目标）",
  "assumptions": [
    "Q1~Qn 暂按文档建议方案作为预期基线",
    "接口路径与字段为建议写法，以研发接口设计为准"
  ],
  "notes": []
}
```

- `modules` 有序：`name` 是分组/排序依据，测试点与用例的 `module` 必须与之完全一致；
- `requirementTitle` 必须与 `api/cases.json`、`e2e/cases.json`、`test-points.json` 中的 `requirementTitle` 一致；
- `sceneTags` 默认 `正向/异常/边界/体验/兼容`；`priorityRule` 会显示在 Xmind 总览中。

## 3. `test-points/<需求标题>/test-points.json`

```json
{
  "requirementTitle": "需求标题",
  "testPoints": [
    {
      "id": "TP-R1-01",
      "module": "R1 智能日期视图",
      "point": "今天视图展示 dueDate=today 的全部任务，未完成在前已完成沉底；新建默认预填今天",
      "priority": "P0",
      "layer": "API+E2E",
      "source": "R1 验收标准 1"
    }
  ]
}
```

- `id`：`TP-<大写模块代码>-<2 位以上序号>`，全局唯一、不复用；
- `module` ∈ `meta.modules[].name`；`priority` ∈ `P0/P1/P2`；`layer` 为建议类型（`API` / `E2E` / `API+E2E`）；
- 每个测试点必须至少被一条用例引用。

## 4. `api/cases.json`（仅 API 用例）与 `e2e/cases.json`（仅 E2E 用例）

```json
// api/cases.json
{
  "requirementTitle": "需求标题",
  "type": "API",
  "cases": [
    {
      "id": "TC-API-001",
      "type": "API",
      "module": "R2 重复任务",
      "title": "重复规则创建校验（选项、必须截止日期、结束日期）",
      "priority": "P0",
      "scene": "异常",
      "tps": ["TP-R2-01"],
      "detail": {
        "interface": "POST /api/tasks、PATCH /api/tasks/:id（recurrence 字段；以研发设计为准）",
        "request": "分别提交：每天/每周多选周一、三、五/每周空选/每月 31/每月 0 或 32/选重复但无 dueDate 等",
        "expected": "合法组合成功；每周未选天、每月越界、无日期选重复等返回 400 字段错误；结束日期晚于下一期时不生成"
      }
    }
  ]
}
```

```json
// e2e/cases.json
{
  "requirementTitle": "需求标题",
  "type": "E2E",
  "cases": [
    {
      "id": "TC-E2E-001",
      "type": "E2E",
      "module": "R2 重复任务",
      "title": "新建每天重复任务：无日期自动填今天、完成生成下一期与双击幂等",
      "priority": "P0",
      "scene": "正向",
      "tps": ["TP-R2-01", "TP-R2-02"],
      "detail": {
        "precondition": "已打开 TaskFlow 并准备用例所需数据；涉及日期时以文档基准日 2026-12-18 为准",
        "steps": ["新建任务，重复选「每天」，不填截止日期", "创建带子任务与提醒的任务并保存", "完成当前期（含快速双击）并查看下一期"],
        "expected": "未填日期自动填今天并提示；仅生成 1 条下一期；字段与子任务继承且子任务全部未勾选；不继承完成状态；无重复期次"
      }
    }
  ]
}
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| 顶层 `requirementTitle` | 是 | 与 `meta.json` 一致 |
| 顶层 `type` | 是 | API 文件必须为 `"API"`；E2E 文件必须为 `"E2E"` |
| 顶层 `cases` | 是 | 仅放对应类型用例，不能混放 |
| `cases[].id` | 是 | `TC-API-001…`（仅 API 文件）/ `TC-E2E-001…`（仅 E2E 文件）；全局唯一 |
| `cases[].type` | 是 | 与所在文件一致（`API` / `E2E`） |
| `cases[].module` | 是 | `meta.modules[].name` 之一 |
| `cases[].title` | 是 | 场景 + 关键结果 |
| `cases[].priority` | 是 | `P0` / `P1` / `P2`，恰好一个 |
| `cases[].scene` | 是 | `meta.sceneTags` 之一 |
| `cases[].tps` | 是 | 非空数组，引用存在测试点；所有测试点都必须被引用 |
| `detail`（API） | 是 | `interface`、`request`、`expected` |
| `detail`（E2E） | 是 | `precondition`、`steps`（字符串或数组）、`expected` |

> 可选扩展字段（如 `automation: { file, testName }`）可用于记录用例→测试映射；不要改变以上必填字段的类型与含义。

## 5. Runner 配置（TaskFlow 已采用；其他项目按实际框架适配）

### `playwright.config.js`

```js
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',           // 关键：只收各需求 e2e/ 下的 spec，避免误收 api/*.test.js
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, channel: 'chrome', locale: 'zh-CN', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node --disable-warning=ExperimentalWarning server/index.js',
    url: `${baseURL}/api/health`,
    env: { PORT: String(PORT), DB_PATH: ':memory:', NODE_ENV: 'test' },
    reuseExistingServer: false,
  },
});
```

### `package.json` scripts

```json
{
  "test:api": "node --disable-warning=ExperimentalWarning --test tests/*/api/*.test.js",
  "test:e2e": "playwright test",
  "test": "npm run test:api && npm run test:e2e"
}
```

- `tests/*/api/*.test.js` 自动覆盖所有需求目录的 API 测试；E2E 通过 `testDir + testMatch` 自动发现所有需求目录的 `*.spec.js`。
- 共享 helpers：`tests/support/helpers.js`；spec 在 `tests/<需求>/e2e/` 下用 `../../support/helpers.js` 引入；API 测试在 `tests/<需求>/api/` 下用 `../../../server/...` 引入服务端。
- 其他技术栈：API 测试脚本与 E2E 配置要分别只收集对应目录/后缀；若新增需求目录后配置没自动发现，需要更新配置并在需求 README 写明。

## 6. 初始化与校验脚本

```bash
# 初始化需求目录（按需求标题；已存在 JSON 时默认报错不覆盖）
python3 <skill_dir>/scripts/init_tests_dir.py \
  --title "<需求标题>" --root <项目根目录> \
  --doc-title "<文档标题>" --version "V1.0" --doc-date "YYYY-MM-DD" \
  --author "<作者>" --status "待评审" --url "<文档链接>"

# 校验 tests 目录结构（新需求加 --strict-cases 强制要求 cases.json）
python3 <skill_dir>/scripts/check_tests_layout.py --root <项目根目录> --strict-cases

# 校验某个需求
python3 <skill_dir>/scripts/check_tests_layout.py --root <项目根目录> --title "<需求标题>" --strict-cases
```

`check_tests_layout.py` 检查：

- 每个需求目录必须有 `api/` 与 `e2e/`，且分别有 `*.test.js` / `*.spec.js`；
- `api/` 下不能出现 `*.spec.js`，`e2e/` 下不能出现 `*.test.js`；
- 存在 `api/cases.json` / `e2e/cases.json` 时：顶层 `type` 与文件匹配、`requirementTitle` 与 `meta.json` 一致、用例类型/编号前缀纯净、必填字段与 detail 完整、`tps` 存在；
- 存在 `meta.json` 与 `test-points.json` 时：模块合法、测试点编号/优先级合法、所有测试点被用例引用；
- 基线遗留目录（无 `meta.json` / `cases.json`）只在非 `--strict-cases` 下给出 WARN，不算失败。

## 7. 交付前自检

- [ ] 需求目录名 = 需求标题清理后的文本，且 `meta.json` / `api/cases.json` / `e2e/cases.json` / `test-points.json` 的 `requirementTitle` 一致；
- [ ] `api/cases.json` 里没有 `TC-E2E-*` / `type: E2E`；`e2e/cases.json` 里没有 `TC-API-*` / `type: API`；
- [ ] 每个需求目录有可执行 API 测试与 E2E 测试；测试名包含用例编号或在 README 有映射；
- [ ] 每个测试点被引用；未覆盖内容记录在 `meta.assumptions` / README；
- [ ] runner 配置/脚本能发现新目录中的测试；`check_tests_layout.py --strict-cases` 通过；
- [ ] `npm run test:api`、`npm run test:e2e` 真实运行通过（或明确报告阻塞原因）；
- [ ] 不固定 `waitForTimeout`、不依赖执行顺序、不访问生产数据；既有基线回归通过。
