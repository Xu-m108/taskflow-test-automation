# 测试验证归档（Verification Archive）

> 记录每次需求 / 迭代**测试验证完成后**的真实结果、覆盖结论、问题修复、缺口与知识落点。
> 事实源仍是 `tests/`、`cases.json`、测试代码与配置；本目录解释「这次验证了什么、结果如何、沉淀到哪」。
> 归档流程与模板见 Skill：`test-knowledge-archive`（`skills/test-knowledge-archive/`）。

## 目录与命名

```text
docs/knowledge-base/06-archive/
├── README.md                                  # 本索引
└── TaskFlow 新功能需求文档/
    └── 2026-12-21-test-verification.md        # 一次验证一份记录（目录名与 tests/ 下需求目录一致）
```

- 归档目录名必须与 `tests/` 下的需求目录名完全一致；
- 同一天复测：在原记录末尾追加「复测记录」小节并更新顶部结论，不新建同名文件；
- 不同日期复测：新建「验证日期-test-verification.md」并回链上一份记录；
- 不写入账号密码、Token、Cookie、真实用户数据；失败、跳过、未执行项如实记录。

## 归档索引

| 需求标题 | 最近验证日期 | 结论 | 记录 | 维护人 / Owner |
| --- | --- | --- | --- | --- |
| [TaskFlow 新功能需求文档](TaskFlow%20新功能需求文档/2026-12-21-test-verification.md) | 2026-12-21 | 通过（API 9 + E2E 12；全量 18 + 30） | [2026-12-21-test-verification.md](TaskFlow%20新功能需求文档/2026-12-21-test-verification.md) | TaskFlow 项目组 |

## 归档后至少同步的位置

1. 本索引（新增/更新需求行）；
2. `tests/需求目录名/README.md`（运行结果、日期、回链本目录记录）；
3. `tests/README.md`、根 `README.md`（测试数量/命令/结果变化时）；
4. `test-points/需求目录名/`、`test-cases/需求目录名/README.md`（覆盖状态/统计/命令变化时）；
5. `docs/knowledge-base/02-testing/e2e-playbook.md`、`01-system/api-and-domain.md`、`03-decisions/`、`05-retro/lessons-learned.md`（按知识类型回写）。

## 校验

```bash
# 在 todo-system 根目录
python3 skills/test-knowledge-archive/scripts/check_archive.py \
  --root . --title "TaskFlow 新功能需求文档" --date 2026-12-21
```
