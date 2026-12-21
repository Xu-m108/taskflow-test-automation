# TaskFlow 新功能需求文档 — Xmind 测试用例

- 需求来源：[TaskFlow 新功能需求文档 V1.0](../../docs/requirements/taskflow-v2.md)（2026-12-18，状态：待评审）
- 配套 Skills：
  - `test-code-generator`：生成/维护 `tests/<需求标题>/` 下的 `meta.json`、API/E2E `cases.json`、可执行 API/E2E 测试与 README；
  - `test-case-xmind`：读取 `tests/<需求标题>/` 的拆分 JSON 生成 Xmind 与 `test-points/<需求标题>/test-points.md`。
- 交付规范：[测试用例 Xmind 交付规范](../../docs/knowledge-base/02-testing/test-case-xmind-convention.md)
- 目录规范：按**需求标题**分目录，详见 [test-cases/README.md](../README.md)

## 各目录的职责（同名需求标题）

```text
todo-system/
├── tests/
│   └── TaskFlow 新功能需求文档/                 # 可执行测试 + case JSON（主数据源）
│       ├── meta.json
│       ├── api/{cases.json, features.test.js}   # API 用例 JSON + API 测试（37 条用例 / 9 个 test）
│       ├── e2e/{cases.json, *.spec.js}          # E2E 用例 JSON + E2E 测试（53 条用例 / 12 个 test）
│       └── README.md
├── test-points/
│   └── TaskFlow 新功能需求文档/
│       ├── test-points.json                     # 67 个测试点（结构化）
│       └── test-points.md                       # 测试点文档（审查 / 回链）
└── test-cases/
    └── TaskFlow 新功能需求文档/
        ├── README.md                            # 本文件
        └── exports/
            └── TaskFlow 新功能需求文档-测试用例.xmind   # 主交付物
```

- 本目录只存放 Xmind 产物与说明；**API/E2E 用例 JSON 与可执行测试在 `tests/TaskFlow 新功能需求文档/`**；
- 旧版 `test-cases/<需求>/json/*`（meta/cases JSON）已迁出到 `tests/<需求>/` 并移除；旧 Xmind 文件已废弃，Xmind 中旧标签页可关闭。

## 产物

| 文件 | 说明 |
| --- | --- |
| `exports/TaskFlow 新功能需求文档-测试用例.xmind` | **主交付物**：3 个工作表（总览 / API 测试用例 / E2E 测试用例），已用 Xmind 27.01.05089 验证 |
| `../../tests/TaskFlow 新功能需求文档/api/cases.json` | API 用例：37 个（`TC-API-001` ~ `TC-API-037`，仅 API） |
| `../../tests/TaskFlow 新功能需求文档/e2e/cases.json` | E2E 用例：53 个（`TC-E2E-001` ~ `TC-E2E-053`，仅 E2E） |
| `../../tests/TaskFlow 新功能需求文档/api/features.test.js` | API 可执行测试：9 个 test |
| `../../tests/TaskFlow 新功能需求文档/e2e/{planning,efficiency,advanced}.spec.js` | E2E 可执行测试：12 个 test |
| `../../test-points/TaskFlow 新功能需求文档/test-points.json` / `.md` | 测试点：67 个 |

## 校验与生成命令

```bash
cd todo-system

# 1) 校验 tests 目录（按需求、API/E2E 分离、case JSON 纯净、测试文件存在、测试点回链）
python3 skills/test-code-generator/scripts/check_tests_layout.py \
  --root . --title "TaskFlow 新功能需求文档" --strict-cases

# 2) 读取 tests/<需求标题>/ 的拆分 JSON 生成 Xmind + 测试点文档
python3 skills/test-case-xmind/scripts/generate_test_cases.py \
  --tests-dir "tests/TaskFlow 新功能需求文档" \
  --test-points-json "test-points/TaskFlow 新功能需求文档/test-points.json" \
  --test-points-md "test-points/TaskFlow 新功能需求文档/test-points.md"

# 3) 运行测试
npm run test:api    # 18 passed（基线 9 + 本需求 9）
npm run test:e2e    # 30 passed（基线 18 + 本需求 12）
```

- 如 Xmind 正打开该文件，重新生成前请先关闭对应标签页（或换新文件名）再打开，避免看到旧缓存。

## 用例统计（共 90 个）

| 类型 | 总数 | P0 | P1 | P2 |
| --- | ---: | ---: | ---: | ---: |
| API 测试用例 | 37 | 16 | 14 | 7 |
| E2E 测试用例 | 53 | 18 | 23 | 12 |
| **合计** | **90** | **34** | **37** | **19** |

| 模块 | API | E2E | 合计 |
| --- | ---: | ---: | ---: |
| 全局规则 | 3 | 2 | 5 |
| R1 智能日期视图 | 1 | 4 | 5 |
| R2 重复任务 | 5 | 5 | 10 |
| R3 子任务清单 | 4 | 6 | 10 |
| R4 截止时间与提醒 | 6 | 7 | 13 |
| R5 自然语言快速录入 | 4 | 4 | 8 |
| R6 自定义筛选视图 | 3 | 5 | 8 |
| R7 批量操作与撤销 | 3 | 6 | 9 |
| R8 日历视图 | 1 | 4 | 5 |
| R9 任务模板 | 2 | 3 | 5 |
| R10 导出、导入与备份 | 4 | 4 | 8 |
| 非功能与回归 | 1 | 3 | 4 |
| **合计** | **37** | **53** | **90** |

- 测试点：**67 个**，每条用例至少回链 1 个测试点，全部测试点均被引用。
- Xmind 校验：3 个工作表、90 个用例节点、**360 个详情子节点（每个用例恰好 4 个）**、523 个主题节点；全部用例备注含完整详情。
  - API 固定子节点：`接口 / 请求 / 预期 / 关联测试点`；
  - E2E 固定子节点：`前置 / 步骤 / 预期 / 关联测试点`。

## Xmind 查看方式（重要）

1. 用 Xmind 打开 `exports/TaskFlow 新功能需求文档-测试用例.xmind`，默认停在 **「总览」**（使用说明、统计、模块索引、标签说明、来源/范围/假设，**不含用例详情**）。
2. 切换窗口**底部的工作表标签**：
   - **「API 测试用例」**（Sheet 2）：模块分支 → `TC-API-xxx` 用例 → 右侧 4 个子节点；
   - **「E2E 测试用例」**（Sheet 3）：模块分支 → `TC-E2E-xxx` 用例 → 右侧 4 个子节点。
3. 每个用例节点带 3 个标签：`[优先级 P0/P1/P2] [类型 API/E2E] [场景 正向/异常/边界/体验/兼容]`。
4. 选中用例节点查看**备注（Notes）**，同样包含完整详情与关联测试点。
5. Xmind 打开大图会自动缩放到全局，可放大查看；若子节点被折叠，点击分支末端展开按钮或右键主题 → 展开分支。

## 范围、优先级与前提假设（请重点评审）

1. **范围**：全局规则 + R1~R10 共 10 项功能（4 个 P0、3 个 P1、3 个 P2）+ 非功能与兼容性要求。
2. **不包含**：文档第 5 节「探索池」3 个方向（共享项目与协作、键盘快捷键与命令面板、每周回顾）暂不排期，未生成用例。
3. **Q1~Q6 暂按文档「建议方案」作为预期基线**（文档状态为待评审）：
   - Q1：重复任务逾期完成后按 `max(原截止日, 完成日)` 顺延，不补生成遗漏期次；
   - Q2：提醒仅在页面打开时生效，界面明确告知；关闭浏览器后的推送另立项目；
   - Q3：完成父任务先确认再联动勾选全部子任务；取消完成父任务不反向取消子任务；
   - Q4：V1 仅支持覆盖恢复并提示先备份，合并导入后续再评估；
   - Q5：快速添加 V1 不解析重复规则，保留原文，待 R2 稳定后再评估；
   - Q6：保存视图 V1 仅本地个人视图，团队共享随协作方向评估。
4. **接口命名**：API 用例中的接口名与参数为建议写法；实际实现以 `server/` 为准，接口变更时同步更新 `tests/TaskFlow 新功能需求文档/api/cases.json`。
5. **优先级判定规则**：全局规则、P0 功能（R1~R4）主路径/关键校验与回归用例为 P0；P0 功能次要场景、P1 功能（R5~R7）与性能基线为 P1；P2 功能（R8~R10）与兼容性/可访问性为 P2。
6. **既有回归影响**：R7 调整单任务删除交互为「不弹确认，直接删除 + 5 秒撤销」，基线 `tests/TaskFlow 基础功能/e2e/tasks.spec.js` 已按 v2 调整。
