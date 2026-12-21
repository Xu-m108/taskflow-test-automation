# 07 统计与日期

> 编号范围：TP-43 ~ TP-46 ｜ 关联模块：统计卡片、逾期 / 今日到期、`GET /api/stats`、`today` 参数
> 索引：[测试点总览](README.md) ｜ 用例目录：[test-case-catalog.md](../docs/knowledge-base/02-testing/test-case-catalog.md)

| 编号 | 测试点（可验证的预期） | 优先级 | 验证层 | 关联用例 | 状态 |
| --- | --- | --- | --- | --- | --- |
| TP-43 | 统计 6 字段（total / active / completed / overdue / dueToday / completionRate）准确；空库为 0 且不除零 | P0 | API + E2E | API-01、API-08、E2E-01 | ✅ 已覆盖 |
| TP-44 | 逾期只统计未完成且 `due_date < today`；`dueToday` 只统计未完成且 `due_date = today`；已完成不逾期 | P0 | API + E2E | API-08、E2E-07 | ✅ 已覆盖 |
| TP-45 | 统计的「今天」可由 `today` 参数指定（前端传浏览器本地日期）；非法 `today` 返回 400 | P1 | API + E2E | API-08、E2E-07 | ✅ 已覆盖 |
| TP-46 | 逾期卡片在 `overdue > 0` 时高亮并提示「需要尽快处理」，完成后恢复为「没有逾期任务」 | P1 | E2E | E2E-07 | ✅ 已覆盖 |

## 相关缺口

- 浏览器与服务器时区不同的真实跨时区端到端场景：见 [10-gaps.md](10-gaps.md) TP-64。
- 日期口径的事实源：[API 与领域规则 · `GET /api/stats`](../docs/knowledge-base/01-system/api-and-domain.md#get-apistats)。
