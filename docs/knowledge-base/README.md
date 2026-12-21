# TaskFlow 工程知识库

> 本知识库是「TaskFlow 待办事项管理系统」在开发、测试与技术选型过程中形成的可复用知识资产。
> 目标不是堆放文档，而是让团队成员在遇到问题时能快速找到：**结论是什么、为什么、怎么做、边界在哪、找谁确认**。

- 种子版本：v1.0（2026-12-17）
- 当前版本：v2.0（2026-12-21，回填 v2 接口、数据模型、用例目录与验证归档）
- 当前范围：系统设计、API 与领域规则（v1 基线 + v2 增量）、测试点设计、E2E 测试体系、元素定位策略、技术决策、模板、复盘、验证归档
- 维护方式：Docs-as-Code，与代码同仓库、同评审、同版本

---

## 1. 快速导航：我想了解什么？

| 我想…… | 先看这篇 | 适合谁 |
| --- | --- | --- |
| 了解系统全貌、模块划分与数据流 | [系统架构与模块职责](01-system/architecture.md) | 新加入的研发、测试、评审人 |
| 查接口、字段规则、错误码、排序口径 | [API 与领域规则](01-system/api-and-domain.md) | 前端、后端、测试 |
| 学 E2E 怎么写、怎么跑、怎么排障 | [E2E 测试手册](02-testing/e2e-playbook.md) | 测试、前端、值班同学 |
| 决定页面元素怎么定位 / 公司项目要不要用 data-testid | [页面元素定位策略](02-testing/locator-strategy.md) + [ADR-001](03-decisions/ADR-001-locator-strategy.md) | 测试、前端、Tech Lead |
| 测试点怎么设计、本项目验证了哪些点、还缺什么 | [测试点清单（独立目录）](../../test-points/README.md) | 测试、产品、研发 |
| 新需求的测试点怎么审、测试用例 Xmind 怎么交付 | [测试用例 Xmind 交付规范](02-testing/test-case-xmind-convention.md) | 测试、产品、研发 |
| 看现在有哪些测试用例、覆盖了什么、没覆盖什么 | [测试用例目录与追踪矩阵](02-testing/test-case-catalog.md) | 测试、产品、研发 |
| 看最近一次验证结果、覆盖结论与知识落点 | [v2 测试验证归档](06-archive/TaskFlow%20新功能需求文档/2026-12-21-test-verification.md) | 测试、产品、研发 |
| 看当时为什么这样选 | [决策记录 ADR](03-decisions/) | 评审人、后来者 |
| 直接套用模板写新文档 | [模板目录](04-templates/) | 所有人 |
| 避免重复踩坑 | [实践复盘与经验](05-retro/lessons-learned.md) | 所有人 |
| 跑起系统、执行测试、看报告 | [项目 README](../../README.md) 的「快速开始」「测试」章节 | 所有人 |
| 测试验证完成后归档结果、回写知识库 | [测试验证归档](06-archive/README.md)（Skill：`test-knowledge-archive`） | 测试、研发 |

---

## 2. 知识库结构

```text
docs/knowledge-base/
├── README.md                             # 入口：导航、分类法、沉淀与维护机制
├── 01-system/
│   ├── architecture.md                   # 架构、模块职责、关键数据流、运行环境
│   └── api-and-domain.md                 # 11 个 API 清单、错误码、业务规则、数据模型
├── 02-testing/
│   ├── test-case-xmind-convention.md     # 测试用例 Xmind 交付规范（优先级 + API/E2E 标签）
│   ├── e2e-playbook.md                   # E2E 写法、命令、排障、稳定性治理、CI
│   ├── locator-strategy.md               # 定位优先级、决策树、公司项目建议、命名规范
│   └── test-case-catalog.md              # 30 E2E + 18 API 用例目录、追踪矩阵、未覆盖项（v1 + v2）
├── 03-decisions/
│   ├── ADR-001-locator-strategy.md       # 为什么语义优先；什么时候切换为 testid 契约
│   ├── ADR-002-e2e-test-architecture.md  # 真实服务 + 内存库 + 串行 + API 重置
│   └── ADR-003-stack-and-storage.md      # Node 22 + Express 5 + node:sqlite + 零构建前端
├── 04-templates/
│   ├── article-template.md               # 通用知识文章模板（Runbook / How-to / FAQ）
│   ├── adr-template.md                   # 架构 / 技术决策记录模板
│   └── test-case-template.md             # 测试用例模板
├── 05-retro/
│   └── lessons-learned.md                # 本项目已经踩过的坑与可复用结论
└── 06-archive/
    ├── README.md                         # 测试验证归档索引、命名与回写约定
    └── TaskFlow 新功能需求文档/
        └── 2026-12-21-test-verification.md  # v2 全量验证记录（9 + 12，全量 18 + 30）
```

> **测试点已拆为独立目录**：`todo-system/test-points/`（与 `docs/` 平级），按模块分文件，不再放在知识库内。
> 入口：[测试点总览](../../test-points/README.md) ｜ 模板：[test-points/TEMPLATE.md](../../test-points/TEMPLATE.md)。

---

## 3. 知识分类法：不是所有内容都叫「文档」

沉淀前先判断内容属于哪一类，不同类别用不同载体、不同评审方式：

| 知识类型 | 回答的问题 | 载体 | 本库示例 | 维护触发 |
| --- | --- | --- | --- | --- |
| 事实 / 规范 | 是什么、允许什么、不允许什么 | 参考文档 | [API 与领域规则](01-system/api-and-domain.md) | 接口、字段、规则变化时 |
| 操作手册 | 怎么一步步做成 | Playbook / Runbook | [E2E 测试手册](02-testing/e2e-playbook.md) | 命令、环境、流程变化时 |
| 决策记录 | 为什么选 A 不选 B，何时复审 | ADR | [ADR-001](03-decisions/ADR-001-locator-strategy.md) | 决策被推翻或条件变化时 |
| 经验案例 | 遇到过什么问题、下次怎么避免 | 复盘 / FAQ | [实践复盘](05-retro/lessons-learned.md) | 每次故障、返工、争议后 |
| 可复用资产 | 下次直接套用什么 | 模板 / 代码片段 / 配置 | [模板目录](04-templates/) | 发现重复模式时 |
| 事实源 | 系统当前真实行为 | 代码、测试、配置 | `server/`、`tests/`、`playwright.config.js` | 随代码提交更新 |

> **一条重要原则：代码和测试是事实源，文档负责解释「为什么」和「怎么用」，不复制全部实现细节。**
> 当文档与代码冲突时，以代码和测试为准，并立即修正文档。

### 一条合格知识的最小结构

1. **适用场景**：谁、在什么情况下用；
2. **一句话结论**：先给答案，别让读者读到最后才明白；
3. **依据 / 理由**：为什么是这样；
4. **可执行示例**：命令、代码、配置或步骤；
5. **边界与反例**：什么时候不适用；
6. **关联链接**：代码、测试、ADR、相关文章；
7. **维护信息**：Owner、最后更新 / 复审时间。

没有「边界」的知识，通常会在推广时被误用。

---

## 4. 沉淀机制：知识是怎么长出来的

知识库不能只靠「抽空写文档」，要把沉淀嵌进日常工作流。

### 4.1 五类触发时机

| 触发时机 | 立即沉淀什么 | 落到哪里 |
| --- | --- | --- |
| 完成一个功能 / 修完一个 Bug | 领域规则、接口变化、回归用例 | 更新 API 文档、用例目录；Bug 必须补回归用例 |
| 做技术选型 / 方案评审 | 背景、备选方案、取舍、复审条件 | 新增 ADR |
| 排查完一个非平凡问题 | 现象、根因、定位过程、修复、如何预防 | 复盘条目 / FAQ / Runbook |
| 同一个问题被问第 2 次 | 标准答案与入口 | FAQ 或导航表 |
| 上线 / 迭代复盘 | 做得好的、可改进的、行动项 | 更新 Playbook 与清单 |
| 测试验证完成 | 验证命令与结果、覆盖结论、修复、缺口、知识落点 | `06-archive/<需求标题>/YYYY-MM-DD-test-verification.md` + 回写需求 README |

### 4.2 一次需求 / 任务的「知识完成定义」（Knowledge DoD）

- [ ] 代码完成并通过评审；
- [ ] 自动化测试覆盖新增行为与关键回归；
- [ ] 涉及接口 / 字段 / 规则变化 → 更新参考文档与用例目录；
- [ ] 涉及权衡或新方案 → 新增或更新 ADR；
- [ ] 涉及新操作步骤 / 排查方法 → 更新 Playbook / Runbook；
- [ ] 踩到新坑 → 在复盘或 FAQ 增加一条，并写清「下次怎么提前发现」；
- [ ] 测试验证完成 → 在 `06-archive/<需求标题>/` 写验证归档记录，回写需求 README 与相关文档（Skill：`test-knowledge-archive`）；
- [ ] 更新本 README 的导航（如果新增了文章）。

### 4.3 本次实践里各篇文章是怎么来的

| 原始问题 / 动作 | 沉淀成的知识 |
| --- | --- |
| 「系统怎么搭、为什么用这些技术」 | [架构](01-system/architecture.md)、[ADR-003](03-decisions/ADR-003-stack-and-storage.md) |
| 「涉及到的接口有几个」 | [API 与领域规则](01-system/api-and-domain.md) |
| 「页面元素用的什么定位方法」 | [定位策略](02-testing/locator-strategy.md) |
| 「为什么不用 data-testid」 | [ADR-001](03-decisions/ADR-001-locator-strategy.md) |
| 「公司项目用 data-testid 会更好吗」 | [定位策略 · 公司项目建议](02-testing/locator-strategy.md#6-公司项目建议稳定契约--分层定位) |
| 「给我看测试用例」 | [用例目录](02-testing/test-case-catalog.md) |
| 「写用例前会先生成测试点吗、测试点在哪」 | [测试点总览（独立目录）](../../test-points/README.md)、[测试点模板](../../test-points/TEMPLATE.md) |
| 「测试点用会话审查，测试用例用 Xmind 并标注优先级 / API / E2E」 | [测试用例 Xmind 交付规范](02-testing/test-case-xmind-convention.md) |
| 「E2E 为什么这么设计、怎么排障」 | [E2E 手册](02-testing/e2e-playbook.md)、[ADR-002](03-decisions/ADR-002-e2e-test-architecture.md) |
| 测试首轮失败、CSS 优先级问题、截图动画问题 | [实践复盘](05-retro/lessons-learned.md) |

这就是最朴素的沉淀路径：**真实问题 → 一次回答 → 结构化条目 → 纳入导航 → 有人维护**。

---

## 5. 载体与工具：文档放哪、怎么被找到

### 5.1 推荐的三层载体

| 层级 | 作用 | 载体 | 内容 |
| --- | --- | --- | --- |
| 源头层 | 与代码同生命周期，评审、版本化 | Git 仓库 Markdown（本目录） | 架构、API、ADR、Playbook、用例目录 |
| 发现层 | 方便非研发搜索、浏览、评论 | 飞书文档 / Confluence / Notion | 由源头层同步或生成，不手工双写 |
| 入口层 | 新人第一站、答疑 | Wiki 首页 + FAQ + 搜索标签 | 导航、常见问题、值班入口 |

**建议**：Git 里的 Markdown 是唯一事实源；团队 Wiki 通过手工同步（小团队）或 CI 自动发布（MkDocs / Docusaurus / VitePress / Confluence API）生成。不要同一篇文章在两个地方各改各的。

### 5.2 搜索与标签

- 标题写「问题 / 结论」，不要写「关于……的一些说明」；
- 给文章加稳定标签：`#e2e` `#playwright` `#locator` `#api` `#adr` `#runbook` `#todo-system`；
- 导航表以「我想……」开头，降低检索门槛；
- 在代码注释里反向链接文档（如 `// 定位策略见 docs/knowledge-base/02-testing/locator-strategy.md`）。

### 5.3 同步到公司 Wiki 的映射建议

- 本目录整体可作为「工程效能 / 测试开发」空间下的一个子空间导入；
- `README.md` 作为空间首页；
- `01-system`、`02-testing` 作为「项目手册」；
- `03-decisions` 作为「决策记录」数据库（Confluence 可用 ADR 模板 + 标签，飞书可用多维表格：编号、状态、决策、复审日期）；
- `04-templates` 作为模板中心；
- `05-retro` 作为「复盘与案例库」。

---

## 6. 治理：让知识库不过期

| 机制 | 做法 |
| --- | --- |
| Owner | 每篇文章标注 Owner（角色即可，如「QA Owner」「后端 Owner」），本库种子默认「TaskFlow 项目组」 |
| 变更即更新 | 修改接口、规则、目录结构、定位策略的 PR，必须同步改文档；Code Review 一并检查 |
| 定期复审 | 每季度全量复审一次；高变更模块（API、E2E 配置）每月扫一眼 |
| 去重与合并 | 同一问题只保留一个权威条目，其余位置链接过去 |
| 废弃标记 | 过期内容不直接删：顶部标注「已废弃，替代方案见 …」，保留历史决策上下文 |
| 反馈入口 | 每篇文末留「发现错误 / 补充案例」入口或 Owner 联系人 |
| 度量 | 关注：新人上手时间、重复问题数量、文档失效导致的返工、定位器相关维护耗时、E2E 逃逸缺陷数；不要只统计文档数量 |

### 本库的复审触发条件

- [ ] API 增删改、字段校验或排序 / 统计口径变化 → 更新 `api-and-domain.md`、`test-case-catalog.md`；
- [ ] 测试框架、目录、运行命令变化 → 更新 `e2e-playbook.md`、`README.md`；
- [ ] 引入 `data-testid` 或切换定位策略 → 更新 `locator-strategy.md` 并新增 ADR 或修订 ADR-001；
- [ ] 用例数量变化 → 更新 `test-case-catalog.md`；
- [ ] 出现新的重复问题或事故 → 增加复盘条目或 FAQ。

---

## 7. 如何把这套知识库推广到团队（30 天落地清单）

| 阶段 | 动作 | 产出 |
| --- | --- | --- |
| 第 1 周：种子 | 选定一个真实项目（例如本项目），按本目录结构整理 5–8 篇高价值文档；每篇指定 Owner | 可访问的知识库首页 + 导航 |
| 第 2 周：嵌入流程 | 把 Knowledge DoD 加进 PR / 任务完成清单；选型必须写 ADR；Bug 修复必须补回归用例 | PR 模板、任务模板更新 |
| 第 3 周：发现与答疑 | 在团队群 / Wiki 首页发布；把最近被问到的 10 个问题变成 FAQ 或导航项；做一次 15 分钟分享 | FAQ、分享记录 |
| 第 4 周：复盘与迭代 | 回看哪些文章没人看 / 找不到、哪些重复问题仍在发生；精简导航，补充案例 | 复审记录、下月改进项 |

---

## 8. 使用与贡献

1. 阅读：从上方「快速导航」进入；
2. 新增文章：复制 [通用文章模板](04-templates/article-template.md) 或 [ADR 模板](04-templates/adr-template.md)；
3. 命名：小写短横线，语义清晰，如 `e2e-playbook.md`、`ADR-004-xxx.md`；
4. 提交：与相关代码改动放在同一个 PR 中，说明更新原因；
5. 评审：至少由对应模块 Owner 确认事实正确、边界完整。

> 有问题或想补充案例？直接在仓库提 Issue / PR，或联系 TaskFlow 项目组。
