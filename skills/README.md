# 测试 Skills

仓库内的 4 个可复用测试能力，此处为可独立使用的公开版本：

| Skill | 作用 |
| --- | --- |
| `test-code-generator` | 读需求 / 技术 / 接口文档 → 在会话中输出测试点 → 生成 `tests/<需求标题>/` 下的 `meta.json`、API/E2E `cases.json`、`*.test.js`、`*.spec.js`，并做结构校验与真实运行 |
| `test-case-xmind` | 读取 `tests/<需求标题>/` 的拆分 JSON → 生成带优先级与 API/E2E 标签的多工作表 Xmind，并回写测试点文档 |
| `page-scanner` | 写 E2E 前用 Playwright 扫描页面，输出区域、交互元素、弹窗、提示、接口与推荐定位，识别弱定位与缺少可访问名称 |
| `test-knowledge-archive` | 测试验证完成后归档真实运行证据，回写需求 README、知识库、ADR 与复盘 |

## 使用方式

- 在支持 Skill 的 Agent 环境中，直接引用对应 `SKILL.md`。
- 脚本可独立运行，例如：

```bash
python3 skills/test-code-generator/scripts/check_tests_layout.py --root .
```

## 同步约定

本目录是发布版本；日常修改在内部工作区进行，发布前同步到本目录，避免两份内容漂移。
