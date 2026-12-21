#!/usr/bin/env python3
"""按需求标题初始化 tests 目录与测试点 / Xmind 目录骨架。

用法：
    python3 scripts/init_tests_dir.py --title "需求标题" [--root .] \
        [--doc-title "文档标题"] [--version V1.0] [--doc-date YYYY-MM-DD] \
        [--author ""] [--status ""] [--url ""] [--requirement-id slug] [--force]

创建（已存在同名 JSON 时不覆盖，除非 --force）：
    tests/<需求标题>/meta.json
    tests/<需求标题>/api/cases.json            # 仅 API 用例（空骨架）
    tests/<需求标题>/e2e/cases.json            # 仅 E2E 用例（空骨架）
    tests/<需求标题>/README.md
    test-points/<需求标题>/test-points.json    # 测试点（空骨架）
    test-cases/<需求标题>/exports/             # 可选 Xmind 输出目录
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

ILLEGAL = re.compile(r'[\\/:*?"<>|\x00-\x1f]')


def folder_name(title: str) -> str:
    name = ILLEGAL.sub(" ", title)
    name = re.sub(r"\s+", " ", name).strip().rstrip(".")
    if not name:
        raise ValueError("需求标题清理后为空，请提供有效的需求标题")
    return name[:80].rstrip()


def slugify(title: str, fallback: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", title).strip("-").lower()
    return slug or fallback


def write_json(path: Path, data: object, force: bool) -> bool:
    if path.exists() and not force:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return True


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="按需求标题初始化 tests 目录（API/E2E 分离）与测试点骨架")
    parser.add_argument("--title", required=True, help="需求标题（用于目录名、requirementTitle、Xmind 文件名）")
    parser.add_argument("--root", default=".", help="项目根目录（默认当前目录）")
    parser.add_argument("--doc-title", default=None, help="需求文档标题（默认同需求标题）")
    parser.add_argument("--version", default="V1.0")
    parser.add_argument("--doc-date", default=None, help="文档日期 YYYY-MM-DD（默认今天）")
    parser.add_argument("--author", default="")
    parser.add_argument("--status", default="")
    parser.add_argument("--url", default="")
    parser.add_argument("--requirement-id", default=None, help="英文短横线标识（默认从标题生成或 req-YYYYMMDD）")
    parser.add_argument("--force", action="store_true", help="覆盖已存在的 JSON 骨架（可能清空已有内容，慎用）")
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()
    try:
        folder = folder_name(args.title)
    except ValueError as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1
    today = dt.date.today().isoformat()
    doc_date = args.doc_date or today
    req_id = args.requirement_id or slugify(args.title, f"req-{dt.date.today().strftime('%Y%m%d')}")
    xmind_name = f"{folder}-测试用例.xmind"

    tests_dir = root / "tests" / folder
    tp_dir = root / "test-points" / folder
    tc_dir = root / "test-cases" / folder

    meta = {
        "requirementTitle": folder,
        "requirementId": req_id,
        "xmindName": xmind_name,
        "docTitle": args.doc_title or folder,
        "version": args.version,
        "docDate": doc_date,
        "author": args.author,
        "status": args.status,
        "url": args.url,
        "modules": [],
        "sceneTags": ["正向", "异常", "边界", "体验", "兼容"],
        "priorityRule": "全局规则、P0 功能的主路径与关键校验、既有核心回归为 P0；P0 功能的次要场景、P1 功能与性能基线为 P1；P2 功能、兼容性与可访问性为 P2",
        "scope": "",
        "outOfScope": "",
        "assumptions": [],
        "notes": [],
    }
    api_doc = {"requirementTitle": folder, "type": "API", "cases": []}
    e2e_doc = {"requirementTitle": folder, "type": "E2E", "cases": []}
    tp_doc = {"requirementTitle": folder, "testPoints": []}

    targets = [
        (tests_dir / "meta.json", meta),
        (tests_dir / "api" / "cases.json", api_doc),
        (tests_dir / "e2e" / "cases.json", e2e_doc),
        (tp_dir / "test-points.json", tp_doc),
    ]
    existing = [p for p, _ in targets if p.exists()]
    if existing and not args.force:
        print("[FAIL] 以下文件已存在，未做任何修改（如需覆盖 JSON 骨架请确认后加 --force）：", file=sys.stderr)
        for p in existing:
            print(f"  - {p.relative_to(root)}", file=sys.stderr)
        return 1

    for path, data in targets:
        write_json(path, data, force=True)
    (tests_dir / "api").mkdir(parents=True, exist_ok=True)
    (tests_dir / "e2e").mkdir(parents=True, exist_ok=True)
    (tc_dir / "exports").mkdir(parents=True, exist_ok=True)

    readme = tests_dir / "README.md"
    if not readme.exists() or args.force:
        readme.write_text(
            f"# {folder} — 测试目录\n\n"
            f"- 需求来源：{args.url or '（填写文档链接）'}（{doc_date}，{args.author or '（作者）'}，{args.status or '（状态）'}）\n"
            f"- 需求元信息：`meta.json`\n"
            f"- 测试点：`../../test-points/{folder}/test-points.json`、`../../test-points/{folder}/test-points.md`\n"
            f"- Xmind 测试用例（可选）：`../../test-cases/{folder}/exports/{xmind_name}`\n\n"
            "## 目录\n\n"
            "```text\n"
            f"tests/{folder}/\n"
            "├── meta.json          # 需求元信息、模块顺序、范围/假设、优先级口径\n"
            "├── api/\n"
            "│   ├── cases.json     # 仅 API 用例（TC-API-xxx）\n"
            "│   └── *.test.js      # 可执行 API 测试（node:test）\n"
            "├── e2e/\n"
            "│   ├── cases.json     # 仅 E2E 用例（TC-E2E-xxx）\n"
            "│   └── *.spec.js      # 可执行 E2E 测试（Playwright）\n"
            "└── README.md          # 本文件（用例 → 自动化测试映射、运行结果、假设）\n"
            "```\n\n"
            "## 运行命令\n\n"
            "```bash\n"
            "cd " + str(root) + "\n"
            "npm run test:api   # tests/*/api/*.test.js\n"
            "npm run test:e2e   # Playwright: tests/**/*.spec.js\n"
            "```\n",
            encoding="utf-8",
        )

    print(f"[OK] 已按需求标题初始化目录：{folder}")
    for path, _ in targets:
        print(f"  {path.relative_to(root)}")
    print(f"  {readme.relative_to(root)}")
    print(f"  {(tc_dir / 'exports').relative_to(root)}/")
    print("[下一步] 填写 meta.json.modules → 写 test-points.json → 写 api/cases.json 与 e2e/cases.json → 编写测试文件 → 运行 check_tests_layout.py 与测试。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
