# 09 移动端与可访问性

> 编号范围：TP-51 ~ TP-54 ｜ 关联模块：移动端抽屉导航、弹窗焦点与键盘、语义角色与 ARIA 属性
> 索引：[测试点总览](README.md) ｜ 用例目录：[test-case-catalog.md](../docs/knowledge-base/02-testing/test-case-catalog.md)

| 编号 | 测试点（可验证的预期） | 优先级 | 验证层 | 关联用例 | 状态 |
| --- | --- | --- | --- | --- | --- |
| TP-51 | 移动端（390×844）：侧边栏初始不在视口，菜单按钮可打开抽屉与遮罩并出现在视口内 | P0 | E2E | E2E-18 | ✅ 已覆盖 |
| TP-52 | 移动端选择项目后抽屉自动收起并进入项目视图；点击遮罩可关闭抽屉 | P1 | E2E | E2E-18 | ✅ 已覆盖 |
| TP-53 | 弹窗打开自动聚焦标题输入框；校验失败聚焦并标记 `aria-invalid`；Esc 可关闭弹窗且不产生脏数据 | P1 | E2E | E2E-02、E2E-03 | ✅ 已覆盖 |
| TP-54 | 语义与 ARIA：弹窗可访问名称来自标题；Tab `aria-selected`；错误横幅 `role="alert"`；任务勾选框名称随完成状态翻转 | P1 | E2E | E2E-01、E2E-03、E2E-05、E2E-16、E2E-17 | ✅ 已覆盖 |

## 相关缺口

- 桌面端（>960px）不显示移动端菜单按钮与侧边栏关闭按钮：见 [10-gaps.md](10-gaps.md) TP-55（历史 CSS 优先级 Bug 的回归点）。
- axe 自动可访问性扫描与 `prefers-reduced-motion` 检查：见 TP-58、TP-68。
- 定位策略（语义 vs `data-testid`）见 [定位策略](../docs/knowledge-base/02-testing/locator-strategy.md) 与 [ADR-001](../docs/knowledge-base/03-decisions/ADR-001-locator-strategy.md)。
