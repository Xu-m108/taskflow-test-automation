# 需求 Xmind 测试用例目录（按需求标题分文件夹）

存放每个需求生成的 **Xmind 测试用例产物与说明**。机器可读的测试点、用例 JSON 与可执行测试位于 `tests/<需求标题>/`（由 `test-code-generator` Skill 生成/维护）。

## 目录规范（按需求标题）

```text
todo-system/
├── tests/<需求标题>/                         # 可执行测试 + case JSON（test-code-generator Skill）
│   ├── meta.json
│   ├── api/{cases.json, *.test.js}           # 仅 API 用例 + API 测试
│   ├── e2e/{cases.json, *.spec.js}           # 仅 E2E 用例 + E2E 测试
│   └── README.md
├── test-points/<需求标题>/                   # 测试点（会话审查 / 回链）
│   ├── test-points.json
│   └── test-points.md
└── test-cases/<需求标题>/                    # Xmind 产物（test-case-xmind Skill）
    ├── README.md
    └── exports/<需求标题>-测试用例.xmind
```

- 文件夹名 = 需求标题清理后的文本（去掉 `/ \ : * ? " < > |` 等非法字符、首尾空白与末尾句点，合并连续空格）。
- 不同需求严格分目录；同名新需求先确认，或用「标题（版本/日期）」区分，不覆盖旧目录。
- **API 与 E2E 分离**：case JSON 与测试文件分别放在 `tests/<需求标题>/api/` 与 `tests/<需求标题>/e2e/`，不混放。
- 配套 Skills：
  - `test-code-generator`：生成 `tests/<需求标题>/` 下的 `meta.json`、API/E2E `cases.json`、`*.test.js`、`*.spec.js`、README，并校验与运行测试；
  - `test-case-xmind`：读取 `tests/<需求标题>/` 的拆分 JSON 生成 Xmind 与 `test-points/<需求标题>/test-points.md`。
- 交付规范：[测试用例 Xmind 交付规范](../docs/knowledge-base/02-testing/test-case-xmind-convention.md)；tests 目录说明：[tests/README.md](../tests/README.md)。

## 当前需求

| 需求标题 | tests 目录 | 测试点 | Xmind 产物 |
| --- | --- | --- | --- |
| TaskFlow 新功能需求文档 | [`tests/TaskFlow 新功能需求文档/`](../tests/TaskFlow%20新功能需求文档/README.md) | [`test-points/TaskFlow 新功能需求文档/`](../test-points/TaskFlow%20新功能需求文档/test-points.md) | [`exports/TaskFlow 新功能需求文档-测试用例.xmind`](TaskFlow%20新功能需求文档/exports/TaskFlow%20新功能需求文档-测试用例.xmind) |
