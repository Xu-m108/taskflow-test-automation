# 08 异常处理与协议

> 编号范围：TP-47 ~ TP-50 ｜ 关联模块：错误横幅与重试、表单错误展示、统一错误格式、协议兜底
> 索引：[测试点总览](README.md) ｜ 用例目录：[test-case-catalog.md](../docs/knowledge-base/02-testing/test-case-catalog.md)

| 编号 | 测试点（可验证的预期） | 优先级 | 验证层 | 关联用例 | 状态 |
| --- | --- | --- | --- | --- | --- |
| TP-47 | 任务列表接口 500：错误横幅（`role="alert"`）显示服务端文案，加载 / 空状态 / 列表隐藏，结果数「加载失败」；恢复后点击重试成功 | P0 | E2E | E2E-16 | ✅ 已覆盖 |
| TP-48 | 协议错误：非法 JSON → 400 `INVALID_JSON`；数组请求体 → 400 `INVALID_BODY`；>100KB → 413 `PAYLOAD_TOO_LARGE`；未知 API → 404 JSON | P1 | API | API-09 | ✅ 已覆盖 |
| TP-49 | 校验错误统一格式 `{ error: { code, message, fields } }`；前端读取并展示 `message`，必要时聚焦字段 | P1 | API + E2E | API-02、API-05、E2E-17 | ✅ 已覆盖 |
| TP-50 | 更新任务时非法 `completed` / 项目 ID / 日期返回 400 对应字段；未知字段被忽略 | P1 | API | API-05 | ✅ 已覆盖（未知字段忽略未单独断言，归入 [缺口 TP-61](10-gaps.md)） |

## 相关缺口

- 网络断开（fetch 抛错）的提示与重试：见 [10-gaps.md](10-gaps.md) TP-56。
- 未捕获异常的统一 500 响应与不泄露堆栈：见 TP-57。
- 错误码与 HTTP 状态映射的事实源：[API 与领域规则 · 统一错误格式](../docs/knowledge-base/01-system/api-and-domain.md#4-统一错误格式)。
