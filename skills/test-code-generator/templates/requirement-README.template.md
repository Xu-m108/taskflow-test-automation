# <需求标题> — 测试目录

- 需求来源：<文档链接>（日期，作者，状态）
- 元信息：`meta.json`
- 测试点：`../../test-points/<需求标题>/test-points.json`、`../../test-points/<需求标题>/test-points.md`
- Xmind 测试用例（可选）：`../../test-cases/<需求标题>/exports/<需求标题>-测试用例.xmind`

## 目录

```text
tests/<需求标题>/
├── meta.json          # 需求元信息、模块顺序、范围/假设、优先级口径
├── api/
│   ├── cases.json     # 仅 API 用例（TC-API-xxx）
│   └── *.test.js      # 可执行 API 测试
├── e2e/
│   ├── cases.json     # 仅 E2E 用例（TC-E2E-xxx）
│   └── *.spec.js      # 可执行 E2E 测试
└── README.md
```

## 用例 → 自动化映射

| 模块 | 用例编号 | 测试文件 | 测试名 / 覆盖说明 | 状态 |
| --- | --- | --- | --- | --- |
|  | TC-API-xxx | `api/xxx.test.js` | `[TC-API-xxx] ...` | ✅ 自动化 / ○ 手工 / ◐ 部分 |
|  | TC-E2E-xxx | `e2e/xxx.spec.js` | `[TC-E2E-xxx] ...` | ✅ 自动化 |

## 范围、假设与待确认

- 覆盖范围：
- 不包含（探索池 / 非目标）：
- 暂用假设（Q1…Qn、接口未定、回归影响）：

## 运行命令与结果

```bash
npm run test:api
npm run test:e2e
```

- 最近运行：API x passed / E2E y passed（日期/环境）
