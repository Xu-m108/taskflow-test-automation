# 知识归档计划 — <需求标题>（YYYY-MM-DD）

## 1. 验证证据确认

| 项目 | 内容 |
| --- | --- |
| 验证范围 | API / E2E / 手工验证 |
| 实际执行的命令与结果 | `<命令>` → `<结果>` |
| 证据来源 | 本次实跑 / 用户提供日志 / 历史记录 |
| 结论 | 通过 / 部分通过 / 未通过 |

## 2. 归档计划

| 知识类型 | 目标文件 | 动作（新增 / 更新 / 不改） | 更新摘要 | 依据（事实源 / 日志） |
| --- | --- | --- | --- | --- |
| 验证归档 | `docs/knowledge-base/06-archive/<需求标题>/YYYY-MM-DD-test-verification.md` | 新增 | 验证结论、命令、覆盖、缺口 | — |
| 归档索引 | `docs/knowledge-base/06-archive/README.md` | 更新 | 添加/刷新本需求行 | — |
| 需求 README | `tests/<需求标题>/README.md` | 更新 | 运行结果 + 回链 | — |
| 测试总览 | `tests/README.md` | 更新/不改 | — | — |
| 根 README | `README.md` | 更新/不改 | — | — |
| 测试点 / 用例 | `test-points/` / `test-cases/` | 更新/不改 | — | — |
| 知识库文章 | `docs/knowledge-base/...` | 更新/不改 | — | — |
| 复盘 / ADR | `lessons-learned.md` / `ADR-NNN` | 更新/新增/不改 | — | — |

## 3. 需要用户确认的事项

- [ ] 新增 ADR / 推翻既有决策
- [ ] 需求范围、优先级口径或假设变更
- [ ] 其他：

## 4. 校验方式

- `python3 <skill_dir>/scripts/check_archive.py --root <项目根目录> --title "<需求标题>" --date YYYY-MM-DD`
- 人工核对数量 / 日期 / 链接在各文档一致，无敏感信息。
