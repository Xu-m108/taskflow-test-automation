# 测试用例 Xmind 交付规范

> 适用场景：根据需求文档 / 技术文档 / 接口文档生成测试用例，并以 Xmind 形式交付给研发、测试、产品评审与执行。
> 上游：[测试点流程](../../../test-points/README.md)（测试点在会话中以 Markdown 输出并评审，**不使用 Xmind**）。
> 事实源：生成的测试用例以 `.xmind` 文件为交付物；已有自动化代码用例的事实源仍是 `tests/`。

## 1. 流程：测试点会话审查 → 测试用例 Xmind

```text
需求 / 技术 / 接口文档
  → ① 生成测试点（Markdown 表格，直接发在会话里，不生成 Xmind）
  → ② 用户在会话中审查：确认 / 修改 / 删除 / 调整优先级与层级
  → ③ 按确认后的测试点编写测试用例
  → ④ 生成测试用例 .xmind：标注优先级 + API / E2E 类型 + 用例详情
  → ⑤ 交付 .xmind，用户在 Xmind 中评审；需要自动化时再落为 E2E / API 代码
```

- **测试点阶段**：会话内 Markdown 表格，至少包含：`测试点编号、模块、验证预期、优先级（P0/P1/P2）、建议类型（API / E2E / API + E2E）、来源（文档章节 / 接口）`。
- **测试用例阶段**：只在测试点经用户确认后生成 Xmind，避免在错误或未确认的范围上编写详细用例。

## 2. 文件与目录约定（按需求标题分文件夹）

每收到一个需求，先根据**需求标题**（`meta.requirementTitle`，缺省用 `meta.docTitle`）在 `test-points/` 与 `test-cases/` 下各创建一个同名文件夹，当前需求的全部测试内容与产物只放在对应文件夹下：

```text
todo-system/
├── tests/
│   └── <需求标题>/                           # 可执行测试 + case JSON（test-code-generator Skill）
│       ├── meta.json                         # 需求元信息、模块顺序、范围/假设、优先级口径
│       ├── api/
│       │   ├── cases.json                    # 仅 API 用例（TC-API-xxx）
│       │   └── *.test.js                     # 可执行 API 测试
│       ├── e2e/
│       │   ├── cases.json                    # 仅 E2E 用例（TC-E2E-xxx）
│       │   └── *.spec.js                     # 可执行 E2E 测试
│       └── README.md
├── test-points/
│   └── <需求标题>/
│       ├── test-points.json                  # 结构化测试点（校验 / 回链）
│       └── test-points.md                    # 测试点文档（会话审查 / 回链用例）
└── test-cases/
    └── <需求标题>/
        ├── README.md                         # 需求来源、范围/假设、产物、校验与生成命令
        └── exports/
            └── <需求标题>-测试用例.xmind       # Xmind 交付物（自动生成，勿手改）
```

- 文件夹名 = 需求标题清理后的文本：去掉 `/ \ : * ? " < > |` 等非法字符、首尾空白与末尾句点，合并连续空格；例如 `TaskFlow 新功能需求文档` → 三个目录同名。
- 同名需求已存在且内容不同（新版本 / 不同需求）：先向用户确认，或用「标题（版本/日期）」区分，不覆盖旧需求目录。
- **API 与 E2E 用例 JSON 必须分开**：`tests/<需求标题>/api/cases.json` 只放 `type: "API"` 的 `TC-API-xxx`；`tests/<需求标题>/e2e/cases.json` 只放 `type: "E2E"` 的 `TC-E2E-xxx`；测试代码也分别放在 `api/*.test.js` 与 `e2e/*.spec.js`；`requirementTitle` 在 `meta.json`、`test-points.json` 与两个 `cases.json` 中保持一致。
- 项目级基线测试（`tests/TaskFlow 基础功能/`）与基线测试点（`test-points/README.md`、`01-*.md` 等）保持不变；需求级测试与测试点放在 `<需求标题>/` 下。
- 当前示例：`tests/TaskFlow 新功能需求文档/{meta.json,api/cases.json,api/features.test.js,e2e/cases.json,e2e/*.spec.js}`、`test-points/TaskFlow 新功能需求文档/{test-points.json,test-points.md}` 与 `test-cases/TaskFlow 新功能需求文档/exports/TaskFlow 新功能需求文档-测试用例.xmind`。
- 文件名使用中文 / 英文均可；同一需求多次迭代时在文件名或 Xmind 总览中标注版本与日期。
- 生成后建议在 Xmind 客户端实际打开验证；重新生成前先关闭 Xmind 中对应标签页，避免显示旧缓存。

## 3. Xmind 结构（默认多 Sheet）

Xmind 文件格式已验证：Xmind 27.01.05089（macOS），采用现代 `content.json`，通过 `scripts/xmind_writer.py` 生成。

| 工作表 | 内容 |
| --- | --- |
| Sheet 1 `总览` | 中心主题：`《需求名》测试用例（N 个）`；分支：`统计`（总数、API 数、E2E 数、P0/P1/P2 分布）、`模块索引`（模块 → 用例数）、`图例与说明`（标签含义、ID 规则、来源文档、生成日期） |
| Sheet 2 `API 测试用例` | 仅放 API 用例；二级分支按模块 / 接口分组（如 `任务接口`、`项目接口`）；三级节点为用例 |
| Sheet 3 `E2E 测试用例` | 仅放 E2E 用例；二级分支按业务模块 / 用户旅程分组；三级节点为用例 |

> 默认把 API 与 E2E 分成两个工作表，同时每个用例节点仍带 `API` / `E2E` 标签，做到「看工作表知道类型、看节点也能直接识别」。
> 如果需求较大或团队更希望按模块分表，可以在生成前调整，但**优先级与类型标签必须保留**。

### 用例节点格式

```
TC-API-003 创建任务-标题为空或纯空格返回 400        ← 用例 ID + 标题
  labels: [P1] [API] [异常]                          ← 优先级 + 类型（+ 可选场景类型）
  ├── 接口：POST /api/tasks
  ├── 请求：{ "title": "   ", "projectId": 1 }
  ├── 预期：400 VALIDATION_ERROR；fields.title = "请输入任务标题"；任务数不变
  └── 关联测试点：TP-08
```

```
TC-E2E-002 创建任务：完整信息入库并在刷新后保留
  labels: [P0] [E2E] [正向]
  ├── 前置条件：已进入任务首页，默认项目「工作 / 个人 / 学习」存在
  ├── 操作步骤
  │   ├── 1. 点击「新建任务」
  │   ├── 2. 填写标题、备注、选择项目 / 优先级 / 截止日期
  │   ├── 3. 点击「创建任务」
  │   └── 4. 刷新页面
  ├── 预期结果
  │   ├── 弹窗关闭，任务出现在列表且徽标正确
  │   ├── 统计 / 进度 / 项目计数同步更新
  │   └── 刷新后任务仍存在
  └── 关联测试点：TP-04、TP-05、TP-06
```

### 标签规范（强制）

| 标签 | 取值 | 说明 |
| --- | --- | --- |
| 优先级 | `P0` / `P1` / `P2` | **每个用例必须且只能有一个**。P0 核心主流程；P1 重要规则与体验；P2 改进项 / 低风险 |
| 类型 | `API` / `E2E` | **每个用例必须且只能有一个**。API 用例与 E2E 用例分表存放并分别编号 |
| 场景类型（可选） | `正向` / `异常` / `边界` / `体验` / `兼容` | 建议标注，便于按风险挑选回归范围 |

### 用例编号规范

- API 用例：`TC-API-001`、`TC-API-002` …（每个 Xmind 内连续编号，不复用）；
- E2E 用例：`TC-E2E-001`、`TC-E2E-002` …；
- 编号写入节点标题，同时可用作后续自动化测试名 / 用例管理平台 ID 的映射。

## 4. 用例内容要求

### 通用要求

- 一个用例验证一个清晰场景（或一条紧密相关的用户旅程），预期结果必须**可判断真假**，不写「正常显示」「功能正确」这类模糊描述；
- 每个用例都挂 `关联测试点：TP-xx`，确保来自已确认的测试点；
- 写清前置条件与测试数据（接口用例给参数 / 请求体；E2E 用例给操作路径与关键数据）；
- 破坏性操作（删除、清除、批量操作）必须覆盖取消与确认分支，或由同组用例覆盖并互相引用。

### API 用例额外字段

- **接口**：`METHOD /path`；
- **请求**：query / path / body 的关键字段与取值；
- **预期**：HTTP 状态码、关键响应字段、错误 `code` / `message` / `fields`，以及数据状态（是否落库 / 是否被修改）；
- 边界与异常优先放 API 用例（字段校验、非法值、404/409/413、转义、权限等）。

### E2E 用例额外字段

- **前置条件**：登录 / 角色、已有数据、所在页面；
- **操作步骤**：按用户可执行的步骤编号，描述「点哪里、填什么、选什么」；
- **预期结果**：用户可见结果（文案、弹窗、空状态、徽标、统计、跳转）+ 必要的刷新后持久化 / 接口结果核对；
- 只把核心用户旅程、前端联动与响应式 / 可访问性检查放 E2E；能用 API 覆盖的边界不重复堆到 E2E。

## 5. 总览统计示例

`Sheet 1 总览` 中至少包含：

```text
统计
├── 用例总数：24
├── API 用例：14（P0 4 / P1 8 / P2 2）
├── E2E 用例：10（P0 4 / P1 5 / P2 1）
└── 覆盖测试点：TP-01 ~ TP-22
图例与说明
├── 标签：[优先级] [类型] [场景类型]
├── 编号：TC-API-xxx / TC-E2E-xxx
├── 来源：需求文档《…》V1.2（章节 3、4）
└── 生成日期：YYYY-MM-DD
```

## 6. 交付前自检

- [ ] 测试点已由用户在会话中确认，用例可回链到对应 `TP-xx`；
- [ ] 每个用例节点都有且只有一个优先级标签、一个类型标签（`API` / `E2E`）；
- [ ] API 与 E2E 用例分表，编号分别连续且不重复；
- [ ] API 用例包含接口、请求、预期响应 / 数据状态；E2E 用例包含前置、步骤、预期结果；
- [ ] 预期结果具体可断言，异常 / 边界 / 取消分支已覆盖；
- [ ] 生成后用 Xmind 实际打开验证，Sheet 数量、用例数量、标签显示正常；
- [ ] 用例编号与标题可直接用于后续自动化或用例管理平台导入。

> 生成工具：`scripts/xmind_writer.py`（Python 标准库，支持多 Sheet、标签与备注）。正式生成时配一个任务专用的转换脚本，从结构化大纲（JSON）生成 `.xmind` 并校验 Sheet / 用例 / 标签完整性。

## 7. 可复用 OpenCode Skills

上述流程已拆成两个互补的 OpenCode Skill，可在任意项目中复用：

| Skill | 位置 | 职责 |
| --- | --- | --- |
| `test-code-generator` | [`skills/test-code-generator/SKILL.md`](../../../skills/test-code-generator/SKILL.md) | 读文档 → 测试点会话审查 → 按需求标题建 `tests/<需求标题>/`；写 `meta.json`、`test-points.json`、`api/cases.json`（仅 API）、`e2e/cases.json`（仅 E2E）→ 生成可执行 `api/*.test.js` 与 `e2e/*.spec.js` → 更新 Runner 配置 → 校验与运行测试 |
| `test-case-xmind` | [`skills/test-case-xmind/SKILL.md`](../../../skills/test-case-xmind/SKILL.md) | 读取 `tests/<需求标题>/` 的拆分 JSON → 生成 Xmind（3 个工作表、4 个固定详情子节点、备注完整详情）+ `test-points.md` → 校验并交付 |
| `page-scanner` | [`skills/page-scanner/SKILL.md`](../../../skills/page-scanner/SKILL.md) | 独立的页面结构扫描：写 E2E 前用 Playwright 打开指定页面/场景，提取区域、交互元素、弹窗、提示、API 与推荐定位，识别弱定位 / 缺少可访问名称，输出 `page-scans/<范围>/{page-map.json,page-map.md,screenshots/}` |

- `test-code-generator` 内容：`scripts/init_tests_dir.py`（按需求标题建 tests / test-points / test-cases 目录与 JSON 骨架）、`scripts/check_tests_layout.py`（tests 目录结构、API/E2E 分离、case JSON 类型纯净、测试文件与测试点回链校验）、`references/{workflow,tests-layout,code-patterns,test-design}.md`、`templates/{api-test,e2e-spec}.template.js`、`templates/{meta,api-cases,e2e-cases}.template.json`、需求 README 模板。
- `test-case-xmind` 内容：`scripts/generate_test_cases.py`（`--tests-dir "tests/<需求标题>"` 读取 `meta.json`、`api/cases.json`、`e2e/cases.json` 与 `test-points.json`，生成 `.xmind` + 测试点文档 + 校验；兼容旧 `--req-dir`/`--spec`）、`scripts/xmind_writer.py`（通用 Xmind 写入器）、`references/`、`templates/`。
- 对话中使用方式：
  - 写 E2E 前需要摸清页面结构：`用 page-scanner 扫描 <url> 的页面结构，输出到 page-scans/<范围>/`（独立 Skill，不负责写测试代码）；
  - 生成 tests 内容：`用 test-code-generator 根据这份文档生成 tests 目录下的 API 与 E2E 测试和 case JSON`；
  - 要 Xmind：先由 `test-code-generator` 生成 `tests/<需求标题>/` 的 JSON 与测试，再用 `test-case-xmind` 生成 Xmind（两个 Skill 按需求标题自动使用同一需求目录）。
- 标准命令：

```bash
# test-code-generator
python3 skills/test-code-generator/scripts/init_tests_dir.py --title "<需求标题>" --root .
python3 skills/test-code-generator/scripts/check_tests_layout.py --root . --title "<需求标题>" --strict-cases

# test-case-xmind
python3 skills/test-case-xmind/scripts/generate_test_cases.py \
  --tests-dir "tests/<需求标题>" \
  --test-points-json "test-points/<需求标题>/test-points.json" \
  --test-points-md "test-points/<需求标题>/test-points.md"
```

- 如果在其他项目/全局使用：把 `skills/test-code-generator/` 与 `skills/test-case-xmind/` 复制到 `~/.config/opencode/skills/`（全局）或目标项目的 `skills/` 即可。
- Skill 的增强：**按需求标题分目录（tests / test-points / test-cases 同名）；API 与 E2E 分目录、分 case JSON 文件（`tests/<需求标题>/api/cases.json`、`e2e/cases.json`）、分测试文件（`*.test.js` / `*.spec.js`）；Xmind 每个用例固定 4 个详情子节点（API：接口/请求/预期/关联测试点；E2E：前置/步骤/预期/关联测试点），并把完整详情同时写入用例备注（Notes）**；生成器强制校验这些规则。
