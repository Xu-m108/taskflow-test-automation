# 输入 JSON、Xmind 输出结构与标签规范

## 1. 目录与产物（按需求标题分文件夹）

```text
<project>/
├── tests/
│   └── <需求标题>/                             # 由 test-code-generator Skill 生成/维护
│       ├── meta.json                           # 输入：需求元信息、模块顺序、范围/假设
│       ├── api/cases.json                      # 输入：仅 API 用例（TC-API-xxx）
│       └── e2e/cases.json                      # 输入：仅 E2E 用例（TC-E2E-xxx）
├── test-points/
│   └── <需求标题>/
│       ├── test-points.json                    # 输入：结构化测试点
│       └── test-points.md                      # 输出：测试点文档（审查 / 回链）
└── test-cases/
    └── <需求标题>/
        ├── README.md                           # 来源、范围/假设、产物、生成命令
        └── exports/
            └── <需求标题>-测试用例.xmind        # 输出：主交付物
```

- 目录名 = 需求标题清理后的文本（`meta.requirementTitle` → `meta.docTitle`）：去掉 `/ \ : * ? " < > |` 等非法字符、首尾空白与末尾句点，合并连续空格；同名需求用版本/日期后缀区分，不覆盖旧目录。
- **API 与 E2E 必须拆分在两个 JSON 文件**：`tests/<需求标题>/api/cases.json` 仅 `type: "API"`，`tests/<需求标题>/e2e/cases.json` 仅 `type: "E2E"`；不能混装在同一数组。
- **不要手改 `.xmind`**：修改拆分 JSON 后重新生成，保证数据源与产物一致。
- 输入 JSON 的完整字段定义与模板见配套 `test-code-generator` Skill 的 `references/tests-layout.md` 与 `templates/`；本文件第 2 节给出摘要。

## 2. 输入 JSON 摘要

### `test-points/<需求标题>/test-points.json`

```json
{
  "requirementTitle": "需求标题",
  "testPoints": [
    { "id": "TP-R1-01", "module": "R1 模块名", "point": "可判断真假的预期", "priority": "P0", "layer": "API+E2E", "source": "验收标准 1" }
  ]
}
```

### `tests/<需求标题>/meta.json`

```json
{
  "requirementTitle": "需求标题",
  "requirementId": "req-slug",
  "xmindName": "需求标题-测试用例.xmind",
  "docTitle": "文档标题",
  "version": "V1.0",
  "docDate": "YYYY-MM-DD",
  "author": "作者",
  "status": "待评审",
  "url": "https://example.com/doc",
  "modules": [{ "key": "R1", "name": "R1 模块名" }],
  "sceneTags": ["正向", "异常", "边界", "体验", "兼容"],
  "priorityRule": "优先级判定口径",
  "scope": "覆盖范围",
  "outOfScope": "不包含内容",
  "assumptions": ["Q1~Qn 暂按建议方案", "接口路径为建议写法"],
  "notes": []
}
```

- `modules` 有序，`name` 是分组/排序依据，测试点与用例的 `module` 必须与之完全一致；
- `requirementTitle` 必须与 `test-points.json`、`api/cases.json`、`e2e/cases.json` 中的 `requirementTitle` 一致。

### `tests/<需求标题>/api/cases.json` / `e2e/cases.json`

```json
{
  "requirementTitle": "需求标题",
  "type": "API",
  "cases": [
    {
      "id": "TC-API-001", "type": "API", "module": "R1 模块名", "title": "用例标题",
      "priority": "P0", "scene": "异常", "tps": ["TP-R1-01"],
      "detail": { "interface": "POST /api/x", "request": "输入/参数", "expected": "状态码/字段/数据状态" }
    }
  ]
}
```

```json
{
  "requirementTitle": "需求标题",
  "type": "E2E",
  "cases": [
    {
      "id": "TC-E2E-001", "type": "E2E", "module": "R1 模块名", "title": "用例标题",
      "priority": "P0", "scene": "正向", "tps": ["TP-R1-01"],
      "detail": { "precondition": "前置条件", "steps": ["步骤 1", "步骤 2"], "expected": "可断言的用户可见结果" }
    }
  ]
}
```

- API/E2E 用例公共字段：`id`、`type`、`module`、`title`、`priority`（P0/P1/P2）、`scene`、`tps`（≥1 个存在的测试点）、`detail`；
- API `detail` 必填 `interface`、`request`、`expected`；E2E `detail` 必填 `precondition`、`steps`（字符串或数组，数组自动编号 `1) …；2) …`）、`expected`；
- 所有 `testPoints` 都必须被至少一条用例引用；`id` 全局唯一（`TC-API-001…` / `TC-E2E-001…`）；
- 兼容旧方式：`--req-dir`（旧 `test-cases/<需求>/json/*` 布局）与 `--spec spec.json` 仍可用，但推荐 `--tests-dir "tests/<需求标题>"`。

## 3. Xmind 输出结构

```text
Sheet 1「总览」
  《需求标题》测试用例（N 个）
  ├── 使用说明（先看这里）：3 个工作表说明、4 个子节点说明、备注说明、折叠/缩放查看提示
  ├── 统计：总数 / API（P0/P1/P2）/ E2E（P0/P1/P2）/ 测试点数 / 模块数
  ├── 模块索引：每个模块（API a / E2E e，备注含优先级分布）
  ├── 标签与编号说明：优先级与判定规则、类型、场景、编号、标签顺序、固定子节点
  └── 来源、范围与假设：文档元信息与链接、范围、不包含、假设 1..n、notes

Sheet 2「API 测试用例」
  API 测试用例（a 个）
  └── 模块（n 个）                                  [label: API]
      └── TC-API-001 用例标题                        labels: [P0, API, 异常]
          ├── 接口：…
          ├── 请求：…
          ├── 预期：…
          └── 关联测试点：TP-xx

Sheet 3「E2E 测试用例」
  E2E 测试用例（e 个）
  └── 模块（n 个）                                  [label: E2E]
      └── TC-E2E-001 用例标题                        labels: [P0, E2E, 正向]
          ├── 前置：…
          ├── 步骤：1) …；2) …；3) …
          ├── 预期：…
          └── 关联测试点：TP-xx
```

- **每个用例恰好 4 个详情子节点**（固定前缀，缺内容写“无 / 不适用 / 待研发确认”）：API = 接口 / 请求 / 预期 / 关联测试点；E2E = 前置 / 步骤 / 预期 / 关联测试点。
- **备注（Notes）同步保存完整详情**：`关联测试点`、来源、编号/优先级/类型/场景、`详情：` 下逐条列出 接口/请求/预期（或 前置/步骤/预期）。
- 总览不含用例详情；交付时必须提示用户切换底部工作表 `API 测试用例` / `E2E 测试用例`。
- Xmind 格式：现代 Xmind（2020+，Xmind 27 验证）`content.json`；`.xmind` 为 ZIP，含 `content.json`、`metadata.json`、`manifest.json`。

## 4. 标签规范

| 标签 | 取值 | 必填 | 规则 |
| --- | --- | --- | --- |
| 优先级 | `P0` / `P1` / `P2` | 是 | 每个用例恰好 1 个；不能缺失、不能多个 |
| 类型 | `API` / `E2E` | 是 | 每个用例恰好 1 个；与所在工作表、用例编号前缀、来源 JSON 文件一致 |
| 场景 | `正向` / `异常` / `边界` / `体验` / `兼容` | 是 | 每个用例恰好 1 个；可在 `meta.sceneTags` 自定义同义集合 |

- 标签顺序固定：`[优先级, 类型, 场景]`；用例节点标题：`<编号> <标题>`。
- 不要额外塞第 4 个标签（生成器校验恰好 3 个标签）；补充说明放备注或 `meta.notes`。

## 5. 优先级口径（默认）

| 优先级 | 含义 | 典型用例 |
| --- | --- | --- |
| `P0` | 核心主流程 / 关键校验，失败即阻断或造成数据错误 | 全局规则；P0 功能主路径与关键校验；既有核心回归 |
| `P1` | 重要规则与体验，有 workaround | P0 功能次要场景；P1 功能；性能基线 |
| `P2` | 改进项 / 较低风险 / 增强功能 | P2 功能；兼容性、可访问性专项 |

- 文档本身有功能优先级时，用例优先级原则上对齐（P0 功能主路径 P0、次要边界 P1；P1 功能 P1；P2 功能 P2；性能 P1；兼容/可访问性 P2；回归 P0）。
- 自定义口径写入 `meta.priorityRule`，生成器会显示在总览「标签与编号说明」中；避免把 60% 以上用例标成 P0。

## 6. 生成前自检

- [ ] 需求目录已按需求标题建立，且 `requirementTitle` 在 `meta.json` / `test-points.json` / `api/cases.json` / `e2e/cases.json` 中一致；
- [ ] `api/cases.json` 没有 `TC-E2E-*`，`e2e/cases.json` 没有 `TC-API-*`；
- [ ] 所有用例的 `detail` 字段完整、预期可断言；`tps` 非空且全部测试点被引用；
- [ ] 优先级分布合理；`assumptions` 写清待确认问题、接口未定、范围排除与回归影响。

## 7. 生成后自检

- [ ] `generate_test_cases.py` 输出 `[OK]`，没有 `[FAIL]`；
- [ ] Xmind 3 个工作表标题/顺序正确；
- [ ] 用 Xmind 打开（若可用）：切到 API/E2E 表后，每个用例有 3 个标签 + 4 个子节点；点备注能看到完整详情；
- [ ] 交付说明写明「总览不含用例详情，请切换底部工作表」；
- [ ] 重新生成前关闭 Xmind 旧标签页或用新文件名打开，避免旧缓存。
