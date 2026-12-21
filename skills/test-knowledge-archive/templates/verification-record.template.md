# <需求标题> — 测试验证归档（YYYY-MM-DD）

## 0. 元信息

| 项目 | 内容 |
| --- | --- |
| 需求标题 | <需求标题> |
| 验证日期 | YYYY-MM-DD |
| 归档日期 | YYYY-MM-DD |
| 执行人 / Owner | <角色或姓名> |
| 结论 | 通过 / 部分通过 / 未通过 |
| 需求来源 | [需求文档](<链接>)（版本、日期、状态） |
| 需求目录 | [tests/<需求标题>/](../../../../tests/<需求标题>/README.md) |
| 测试点 | [test-points/<需求标题>/](../../../../test-points/<需求标题>/test-points.md) |
| 用例交付 | [test-cases/<需求标题>/](../../../../test-cases/<需求标题>/README.md) |
| 环境 | Node `<version>` / Google Chrome / SQLite `:memory:` / E2E 端口 `<port>` |
| 归档记录 | 本文件 |

## 1. 一句话结论

用 1–2 句话写清结果：API `<n>` passed、E2E `<n>` passed（耗时 `<x>s`），以及是否仍有关键缺口或待确认项。

## 2. 验证命令与实际结果

| 类型 | 命令 | 结果（passed/failed/skipped） | 耗时 | 来源 | 备注 |
| --- | --- | --- | --- | --- | --- |
| API | `node --disable-warning=ExperimentalWarning --test "tests/<需求标题>/api/*.test.js"` | `<n> passed` | `<x>ms` | 本次实跑 | 覆盖 `<n>` 条 API case |
| E2E | `npm run test:e2e:req -- "<需求关键字>"` | `<n> passed` | `<x>s` | 本次实跑 | 覆盖 `<n>` 条 E2E case |
| 结构校验 | `python3 .../check_tests_layout.py --root . --title "<需求标题>" --strict-cases` | `[OK]` | — | 本次实跑 | — |
| 稳定性复测 | `npx playwright test ... --repeat-each=2` | 未执行 / `<n> passed` | — | — | 如未执行写原因 |

> 环境异常（如端口占用）请写清现象、处理方式（如 `E2E_PORT=4180`）与最终结果。

## 3. 覆盖与映射

### 3.1 数量摘要

| 维度 | 数量 | 说明 |
| --- | ---: | --- |
| API test | `<n>` | `tests/<需求标题>/api/*.test.js` |
| API case | `<n>` | `tests/<需求标题>/api/cases.json` |
| E2E test | `<n>` | `tests/<需求标题>/e2e/*.spec.js` |
| E2E case | `<n>` | `tests/<需求标题>/e2e/cases.json` |
| 测试点 | `<n>` | `test-points/<需求标题>/test-points.json` |

### 3.2 模块 / 用例映射

| 模块 | API test / 覆盖 case | E2E test / 覆盖 case | 验证结果 | 备注 |
| --- | --- | --- | --- | --- |
| `<模块>` | `<test 名>` / `TC-API-xxx` | `<test 名>` / `TC-E2E-xxx` | 通过 | — |

完整映射见 [需求 README](../../../../tests/<需求标题>/README.md)。

## 4. 验证中发现并修复的问题

| 编号 | 现象 | 根因 | 归类（产品/测试/环境/需求） | 修复 / 处理 | 回归验证 |
| --- | --- | --- | --- | --- | --- |
| 1 | 无 / `<现象>` | — | — | — | — |

## 5. 未覆盖、阻塞与风险

- **未自动化 / 未覆盖**：列出未自动化 case ID、手工项或非功能项（如性能、可访问性、多浏览器），以及原因。
- **阻塞 / 未执行**：列出未执行的命令与阻塞原因；没有则写“无”。
- **已知风险**：环境依赖、假设风险、后续复审触发条件。

## 6. 假设与待确认

| 编号 | 假设 / 待确认项 | 当前处理 | 确认人 / 后续动作 |
| --- | --- | --- | --- |
| Q1 | `<假设内容>` | 暂按……验证 | 待产品 / 研发确认 |

## 7. 知识落点（本次更新）

| 知识类型 | 文件 | 更新摘要 |
| --- | --- | --- |
| 验证归档 | `docs/knowledge-base/06-archive/<需求标题>/YYYY-MM-DD-test-verification.md` | 新增本次验证记录 |
| 需求文档 | `tests/<需求标题>/README.md` | 更新运行结果与日期，回链本记录 |
| 测试总览 | `tests/README.md`、`README.md` | 如数量/命令变化则更新 |
| 操作手册 | `docs/knowledge-base/02-testing/e2e-playbook.md` | 如命令/排障变化则更新 |
| 其他 | `<文件>` | `<摘要>` |

## 8. 复现与排障要点

- 测试数据隔离方式（如 `:memory:` + `resetData`）与每次运行重置说明；
- 端口 / 浏览器 / 依赖注意点（如 4173 被占用改用 `E2E_PORT=4180`）；
- 失败排查入口：`test-results/`、`playwright-report/`、trace、失败截图；
- 常用命令：
  ```bash
  # 全量
  npm run test:api
  npm run test:e2e

  # 本需求
  npm run test:e2e:req -- "<需求关键字>"
  npm run test:e2e:case -- "<用例名或文件:行号>"
  ```

## 9. 关联链接

- 需求 README：`../../../../tests/<需求标题>/README.md`
- API 用例 JSON：`../../../../tests/<需求标题>/api/cases.json`
- E2E 用例 JSON：`../../../../tests/<需求标题>/e2e/cases.json`
- 测试点：`../../../../test-points/<需求标题>/test-points.md`
- Xmind 说明：`../../../../test-cases/<需求标题>/README.md`
- 相关 ADR / 文章：`<链接>`

---

### 复测记录（可选）

#### YYYY-MM-DD HH:mm（第 N 次复测）

- **命令**：……
- **结果**：……（与上次差异）
- **结论更新**：……
