---
name: Test Case Xmind Generator
description: 根据需求文档、技术文档或接口文档生成测试点与测试用例。测试点先在会话中以 Markdown 输出供用户审查（不生成 Xmind）；确认后生成带优先级（P0/P1/P2）与类型（API/E2E）标签的 Xmind 测试用例（.xmind，多工作表，含用例详情子节点与备注）。当用户要求“生成测试点 / 测试用例 / 测试用例 Xmind / 根据需求文档写用例 / 评审测试点”时使用。
---

# 测试用例生成（Xmind 交付）

把需求 / 技术 / 接口文档转化为**可评审的测试点**和**可交付的 Xmind 测试用例**。本 skill 内置流程、规范、Xmind 生成器与校验器，不依赖具体项目。

## 核心规则（必须遵守）

1. **测试点不进 Xmind**：测试点直接在会话中用 Markdown 表格输出给用户审查；不生成测试点 Xmind。
2. **测试用例用 Xmind**：用户确认测试点后，生成 `.xmind` 文件；每个用例节点强制带且仅带一个**优先级标签**（`P0` / `P1` / `P2`）和一个**类型标签**（`API` / `E2E`），可再带场景标签（`正向` / `异常` / `边界` / `体验` / `兼容`）。
3. **API 与 E2E 分开**：`总览`、`API 测试用例`、`E2E 测试用例` 三个工作表；API 用例编号 `TC-API-001…`，E2E 用例编号 `TC-E2E-001…`；不混表。
4. **固定详情子节点**（每个用例必须且只能有以下 4 个子节点，缺内容写“无 / 不适用 / 待研发确认”，不能省略）：
   - API：`接口：…`、`请求：…`、`预期：…`、`关联测试点：TP-xx`
   - E2E：`前置：…`、`步骤：…`、`预期：…`、`关联测试点：TP-xx`
5. **详情同时写入备注（Notes）**：用例节点的备注中保存完整详情与关联测试点，确保分支折叠或只开备注时也能看到详情（生成器自动完成）。
6. **每个用例至少回链一个测试点；`testPoints` 中列出的测试点都必须被至少一个用例引用**（未覆盖内容不要放进 testPoints，写入“范围与缺口”）。
7. **先审后写是默认流程**：先给测试点 → 等用户确认 / 修改 → 再生成用例。若用户明确说“先生成测试用例 / 直接生成用例”（跳过测试点审查），则直接生成用例，并在交付时同时给出测试点草稿与假设清单，明确标注“测试点待补审”。
8. **文档有歧义或待确认项时不要静默猜测**：记录为假设（如“Q1–Q6 暂按文档建议方案”），并提醒用户确认；接口路径/字段文档未给出时标注“建议写法，以研发接口设计为准”。
9. **Xmind 生成必须用脚本**，不要手写 XML / 让用户手工画。`.xmind` 格式已用 Xmind 27（2020+ `content.json`）验证；旧版 Xmind 8 需另做 `content.xml` 适配。
10. **按需求标题分目录（必须遵守）**：每收到一个需求，先按需求标题在 `tests/`、`test-points/`、`test-cases/` 下创建同名文件夹；当前需求的测试代码与 case JSON（`tests/<需求标题>/`）、测试点（`test-points/<需求标题>/`）、Xmind 产物（`test-cases/<需求标题>/`）只放在对应需求文件夹中，不与其他需求混放（详见下方「需求目录规范」）。

## 需求目录规范（必须遵守）

以**需求标题**命名文件夹（优先 `meta.requirementTitle`，其次 `meta.docTitle`；若用户只给需求标题就用需求标题）：

```text
tests/<需求标题>/                            # 可执行测试与 case JSON（由 test-code-generator Skill 生成/维护）
├── meta.json                               # 需求元信息、模块顺序、范围/假设、优先级口径
├── api/
│   ├── cases.json                          # 仅 API 用例 TC-API-xxx
│   └── *.test.js                           # 可执行 API 测试
└── e2e/
    ├── cases.json                          # 仅 E2E 用例 TC-E2E-xxx
    └── *.spec.js                           # 可执行 E2E 测试

test-points/<需求标题>/
├── test-points.json                        # 结构化测试点
└── test-points.md                          # 测试点文档（会话审查版 / 回链用例）

test-cases/<需求标题>/
├── README.md                               # 需求来源、范围/假设、产物与生成命令
└── exports/
    └── <需求标题>-测试用例.xmind             # 最终交付物
```

规则：

- 收到需求后**先建目录**，再生成 / 写入任何测试内容或产物；当前需求的所有测试相关内容只放在对应需求文件夹下。
- 文件夹名 = 需求标题清理后的文本：去掉 `/ \ : * ? " < > |` 等路径非法字符与首尾空白/末尾句点，合并连续空格；例如需求标题 `TaskFlow 新功能需求文档` → 三个文件夹都叫 `TaskFlow 新功能需求文档`。
- **API 与 E2E 必须分离**：API case JSON 只放 `tests/<需求标题>/api/cases.json`，E2E case JSON 只放 `tests/<需求标题>/e2e/cases.json`；不得把 API/E2E 混在同一个 JSON 里。
- 若需求标题为空或过于宽泛（如「需求文档」），用文档标题；若同名需求已存在但内容不同（新一版 / 不同需求），先向用户确认，或用「标题（版本/日期）」区分，不直接覆盖旧需求目录。
- 不要在 `tests/`、`test-points/`、`test-cases/` 根目录散落当前需求的产物；项目级基线测试（如 `tests/TaskFlow 基础功能/`）与基线测试点（`test-points/README.md`、`01-*.md`）保持不变。

## 输入与前置确认

- 输入可以是：飞书 / Confluence 等在线文档链接、PDF / Word / Markdown、接口文档、直接粘贴的文本。
- 在线文档：优先读取完整正文与嵌入表格/工作表（飞书嵌入 Sheet 多为 canvas，纯 DOM 取不到文字时用浏览器截图读取，或请用户导出/粘贴）。
- 开始前明确或在输出中声明：文档名称/版本/状态、需求范围（哪些模块做、哪些不做）、优先级口径、探索池/非目标是否排除、目标输出目录与 Xmind 文件名。
- 用户只说“先生成测试用例”时：按第 0 步范围开始，直接产出用例 + 测试点草稿；不要停下来只给测试点。

## 工作流程

### 第 0 步：读取与拆解文档

1. 完整读取文档（含标题、表格、验收标准、非功能要求、待确认问题、版本记录、探索池/非目标）。
2. 提取**需求清单**：模块/功能编号、目标、规则、验收标准、异常与边界、依赖关系、待确认项。
3. 产出简短“范围与假设”清单（可在会话中先给用户看一眼，或随最终交付一并给出）：
   - 覆盖范围与明确不做的内容；
   - 待确认问题暂用的假设（优先采用文档里的“建议方案”）；
   - 文档未定义、需要研发确认的接口/字段。
4. 需求特别大时：默认全量覆盖；若用户要求或范围过大，可先按 P0 / 第一批生成并明确说明后续批次。

### 第 1 步：设计测试点（会话内审查，不生成 Xmind）

按模块输出**测试点草稿**（Markdown 表格），建议列：

```markdown
| 编号 | 模块 | 测试点（可验证的预期） | 优先级 | 建议类型 | 来源 |
| --- | --- | --- | --- | --- | --- |
| TP-R1-01 | R1 智能日期视图 | ……（一句话写清条件和可判断的预期） | P0 | E2E | 验收标准 1 |
```

- 编号规则：`TP-<模块代码>-<两位序号>`（如 `TP-GL-01`、`TP-R1-01`），全局唯一，不复用。
- 每个测试点必须可判断真假，写“在什么条件下结果是什么”，不写“正常显示 / 功能正确”。
- 同时标注**建议类型**（`API` / `E2E` / `API+E2E`），便于后续拆分用例。
- 使用系统化测试设计方法（见 `references/test-design.md`）：功能拆解、等价类、边界值、状态迁移、组合、取消/回滚/重复操作、协议错误、数据一致性、可访问性、兼容性、性能/安全。
- 先保证覆盖：每个验收标准、每条全局规则、每个异常/边界分支至少有一个测试点；再补充非功能与回归影响。

**审查 Gate（默认）**：
- 把测试点表格发到会话，**明确请用户审查**（同意 / 修改 / 删除 / 调整优先级或类型）。
- 用户确认后才进入第 2 步；用户要求调整时先改测试点再继续。
- 若用户明确要求直接生成测试用例（如“先生成测试用例”），可跳过等待：继续第 2 步，最终同时输出测试点草稿与“待审查”提示。

### 第 2 步：把确认后的测试点转成结构化测试用例

**输入数据（由 `test-code-generator` Skill 产出/维护的 `tests/<需求标题>/`，API 与 E2E 分文件）**：

- `tests/<需求标题>/meta.json`：需求元信息、`modules`（有序）、`scope/outOfScope`、`assumptions`、`priorityRule`、`sceneTags`、`xmindName` 等
- `tests/<需求标题>/api/cases.json`：`{ requirementTitle, type: "API", cases: [...] }`（仅 API 用例）
- `tests/<需求标题>/e2e/cases.json`：`{ requirementTitle, type: "E2E", cases: [...] }`（仅 E2E 用例）
- `test-points/<需求标题>/test-points.json`：`{ requirementTitle, testPoints: [...] }`

用例 JSON 字段：

- 公共字段：`id`、`type`、`module`、`title`、`priority`、`scene`、`tps`、`detail`；
- API `detail`：`interface`、`request`、`expected`；
- E2E `detail`：`precondition`、`steps`、`expected`（`steps` 可为字符串或数组，数组会自动编号为 `1) …；2) …`）。
- 输入 JSON 摘要与 Xmind 输出规范见 `references/output-and-labels.md`；目录布局、case JSON 与可执行测试的生成规则见配套 Skill `test-code-generator`。
- 兼容旧方式：`--req-dir`（旧 `test-cases/<需求>/json/*` 布局）与 `--spec <spec.json>` 仍可用，但推荐 `--tests-dir "tests/<需求标题>"`。

用例编写规则：

- **API 用例**：覆盖字段校验、边界、状态码、错误 `code / message / fields`、数据状态（是否落库/被修改）、排序/统计口径、幂等/并发/原子性、迁移/导入校验等；接口名未定时写“建议写法，以研发设计为准”。
- **E2E 用例**：覆盖核心用户旅程、界面联动、空状态/错误态、刷新持久化、键盘/可访问性；只保留高价值用户路径，能用 API 覆盖的边界不要全部重复堆到 E2E。
- **预期结果**必须具体可断言（文案、数量、顺序、样式/类、URL、状态、响应字段、数据状态），不写“正常”。
- **粒度**：一个用例聚焦一个清晰场景或一条紧密相关的用户旅程；长度可控（一个用例 2–6 个预期点）。
- **优先级**（默认，可在 `meta.priorityRule` 覆盖）：
  - `P0`：全局规则、P0 功能的主路径与关键校验、既有核心回归；
  - `P1`：P0 功能的次要场景、P1 功能、性能基线；
  - `P2`：P2 功能、兼容性与可访问性等增强项。
  - 功能本身有 P0/P1/P2 时，用例优先级原则上与之对齐，可在功能内按主/次做一级微调（P0→P1），不要随意把 P2 功能标成 P0。
- **场景标签**：`正向 / 异常 / 边界 / 体验 / 兼容` 选一个最贴切的。
- **数量参考**：单个中等功能 4–10 个用例；10 个功能左右的需求通常 60–120 个用例；不要为了凑数重复同一场景，也不要一个用例塞过多独立场景。

### 第 3 步：用脚本生成 Xmind 并自检

```bash
# 读取 tests/<需求标题>/ 的拆分 JSON → Xmind + 测试点文档 + 校验
python3 <skill_dir>/scripts/generate_test_cases.py \
  --tests-dir "tests/<需求标题>" \
  --test-points-json "test-points/<需求标题>/test-points.json" \
  --test-points-md "test-points/<需求标题>/test-points.md"
```

- 脚本只用 Python 3 标准库，无需 Xmind 客户端或第三方包；`<skill_dir>` 是本 `SKILL.md` 所在目录。
- 输入：`tests/<需求标题>/meta.json`、`api/cases.json`、`e2e/cases.json` 与 `--test-points-json`；`--out-dir` 默认是 `<project>/test-cases/<需求标题>`（由 `tests/<需求标题>` 的位置推导）。
- 生成产物：
  - `test-cases/<需求标题>/exports/<xmindName>`（默认 `meta.xmindName`，否则 `<需求标题>-测试用例.xmind`）；
  - `test-points/<需求标题>/test-points.md`（测试点文档与回链，供审查 / 对照；不传 `--test-points-md` 时默认输出到 `<out-dir>/test-points-draft.md`）。
- 生成器自动校验：`requirementTitle` 一致性、JSON 顶层 `type`、编号唯一与格式、模块合法、优先级/类型/场景标签、API/E2E 分表归属、4 个固定详情子节点前缀、备注含详情、关联测试点存在且全部被引用、Xmind ZIP/JSON 结构。任何一项失败会报错退出，先修复 JSON 再重跑。
- 兼容旧用法：`--spec <spec.json>` 仍可用（单文件混合 cases），但不作为推荐流程。
- 如需单 Sheet 或自定义大纲，可用 `scripts/xmind_writer.py`（支持多 Sheet、标签、备注；CLI：`python3 scripts/xmind_writer.py outline.json out.xmind`）。

**用 Xmind 客户端验证（若本机已安装）**：

1. 用 Xmind 打开导出的 `.xmind`，检查底部工作表标签：`总览`、`API 测试用例`、`E2E 测试用例`；
2. 确认 API 用例在 Sheet 2、E2E 用例在 Sheet 3，展开用例节点能看到 4 个详情子节点；点备注也能看到详情；
3. 若文件正在 Xmind 中打开，重新生成前先关闭对应标签页；或换一个新文件名再打开，避免 Xmind 显示旧缓存；
4. 若 Xmind 不可用，至少确保生成器校验通过，并在交付说明中提示用户自行打开确认。

### 第 4 步：交付与等待反馈

最终回复必须包含：

- **产物路径**：`test-cases/<需求标题>/exports/<xmindName>`（主交付物）、`test-cases/<需求标题>/README.md`；输入数据 `tests/<需求标题>/{meta.json,api/cases.json,e2e/cases.json}`、`test-points/<需求标题>/{test-points.json,test-points.md}`；用例统计；
- **统计**：总用例数、API/E2E 各自数量与 P0/P1/P2 分布、测试点数、模块分布；
- **Xmind 结构提示**：明确说明「总览不含用例详情，用例详情在底部工作表 `API 测试用例` / `E2E 测试用例`；每个用例右侧有 4 个子节点，备注里也有完整详情」——这是用户最容易看漏的地方；
- **范围与排除项**：明确不包含哪些需求/探索池；
- **关键假设 / 待确认问题**：文档状态、Q 问题暂用方案、未定接口字段、回归影响；
- **审查请求**：请用户审查测试点、假设、粒度和优先级；如需修改，改 `tests/<需求标题>/{meta.json,api/cases.json,e2e/cases.json}` 与 `test-points.json` 后重新生成 Xmind。

## 常见坑与处理

- **详情看不到**：Xmind 默认停在「总览」；先确认用户切到 API/E2E 工作表。生成器同时把详情写入备注，避免分支折叠后看不到。
- **固定子节点缺失**：不要用自由文本 children；始终由 `detail` 的 4 个字段生成固定前缀子节点，缺内容也要写“无/不适用/待研发确认”。
- **优先级失真**：不要把 P1/P2 功能的大多数用例都标成 P0；严格按 `priorityRule` 并在总览中写明。
- **测试点未覆盖**：如果某个已设计测试点暂时不生成用例，不要把它留在 `testPoints` 里（生成器会报未引用）；放到 `assumptions`/范围说明中，或补一条对应用例。
- **文档读取不全**：飞书等文档的嵌入表格可能是 canvas，需要滚动加载 / 截图读取；只读到一半时不要开始生成，先确认已完整读取所有章节。
- **文件缓存**：Xmind 会缓存已打开文件；重新生成后需要关闭旧标签页再打开，或输出到新文件名。
- **旧版 Xmind**：本生成器输出 Xmind Zen / 2020+ `content.json` 格式；如用户使用 Xmind 8，需另行生成 `content.xml`。
- **目录混放 / 覆盖旧需求**：每次先按需求标题建 `test-points/<需求标题>/` 与 `test-cases/<需求标题>/`；不要把不同需求的产物混在同一层；同名新需求先确认或用版本/日期后缀，不直接覆盖历史需求目录。

## 参考与模板（相对本目录）

- `references/workflow.md`：完整流程、审查 Gate、文档读取与交付模板
- `references/output-and-labels.md`：输入 JSON（拆分文件）摘要、Xmind 结构、标签/编号/优先级规范、验收清单
- `references/test-design.md`：测试点设计方法、API vs E2E 分层、常见场景库、评审清单
- `templates/spec-template.json`：旧版单文件 `spec.json` 示例（兼容 `--spec`；新流程使用 `tests/<需求标题>/` 的拆分 JSON）
- `templates/test-points-chat-template.md`：会话内测试点审查表格模板
- `scripts/generate_test_cases.py`：拆分 JSON / spec.json → `.xmind` + 测试点文档 + 校验
- `scripts/xmind_writer.py`：通用 Xmind 写入器（多 Sheet / 标签 / 备注；JSON 大纲 → `.xmind`）

> 配套 Skill：`test-code-generator`（生成 `tests/<需求标题>/` 下的 `meta.json`、`api/cases.json` + API 测试、`e2e/cases.json` + E2E 测试，并校验 tests 目录）。推荐流程：`test-code-generator` 生成 tests 内容 → 本 Skill 生成 Xmind → 验证完成后使用 `test-knowledge-archive` 归档知识。
