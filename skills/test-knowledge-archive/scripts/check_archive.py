#!/usr/bin/env python3
"""校验测试验证知识归档的完整性与一致性。

用法：
  python3 check_archive.py --root /path/to/project --title "需求标题" [--date YYYY-MM-DD]

检查项：
  1. tests/<需求标题>/ 与 docs/knowledge-base/06-archive/<需求标题>/*-test-verification.md 存在；
  2. 归档记录包含模板要求的章节关键词；
  3. 归档记录、需求 README、归档索引中没有残留模板占位符；
  4. 归档记录与需求 README 中的相对 Markdown 链接可解析到真实文件；
  5. 需求 README（或 tests/README.md）已回链归档记录；
  6. 归档索引 / 知识库导航是否已收录（提示级）。

仅依赖 Python 3 标准库。
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from urllib.parse import unquote

REQUIRED_SECTIONS = [
    ("元信息", ("元信息",)),
    ("一句话结论", ("一句话结论", "结论")),
    ("验证命令与结果", ("验证命令",)),
    ("覆盖与映射", ("覆盖",)),
    ("问题与修复", ("问题",)),
    ("未覆盖/阻塞/风险", ("未覆盖",)),
    ("知识落点", ("知识落点",)),
    ("关联链接", ("关联",)),
]

PLACEHOLDER_PATTERNS = [
    ("YYYY-MM-DD", re.compile(r"YYYY-MM-DD")),
    ("<需求标题>", re.compile(r"<需求标题>")),
    ("<链接>", re.compile(r"<链接>")),
    ("<现象>", re.compile(r"<现象>")),
    ("<version>", re.compile(r"<version>")),
    ("<port>", re.compile(r"<port>")),
    ("待填写", re.compile(r"待填写")),
    ("TODO", re.compile(r"\bTODO\b")),
]

LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)\n]+)\)")
HEADING_RE = re.compile(r"^#{1,4}\s+(.+?)\s*$", re.MULTILINE)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="校验测试验证知识归档")
    parser.add_argument("--root", default=".", help="项目根目录（含 tests/ 与 docs/）")
    parser.add_argument("--title", required=True, help="需求标题（与 tests/<需求标题> 完全一致）")
    parser.add_argument("--date", help="归档日期 YYYY-MM-DD（默认取最新一份记录）")
    return parser.parse_args()


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def check_headings(record_path: Path, text: str, errors: list[str]) -> None:
    headings = HEADING_RE.findall(text)
    for label, keywords in REQUIRED_SECTIONS:
        if not any(any(kw in heading for kw in keywords) for heading in headings):
            errors.append(f"归档记录缺少必需章节：{label}（{record_path}）")


def check_placeholders(path: Path, text: str, errors: list[str]) -> None:
    for line_no, line in enumerate(text.splitlines(), start=1):
        for label, pattern in PLACEHOLDER_PATTERNS:
            if pattern.search(line):
                errors.append(f"残留模板占位符 {label}：{path}:{line_no}")


def iter_relative_links(text: str):
    for match in LINK_RE.finditer(text):
        raw = match.group(1).strip()
        if not raw or raw.startswith(("http://", "https://", "mailto:", "tel:", "#")):
            continue
        # 去掉可选的 Markdown title：path "title"
        target = raw.split(" \"")[0].strip()
        if target.startswith("<") and target.endswith(">"):
            target = target[1:-1].strip()
        if target.startswith(("http://", "https://", "mailto:", "tel:", "#")):
            continue
        target = unquote(target.split("#", 1)[0].split("?", 1)[0].strip())
        if not target:
            continue
        yield target


def check_links(path: Path, text: str, errors: list[str]) -> None:
    for target in iter_relative_links(text):
        candidate = (path.parent / target).resolve()
        if not candidate.exists():
            errors.append(f"相对链接不存在：{path} -> {target}")


def main() -> int:
    args = parse_args()
    root = Path(args.root).resolve()
    title = args.title.strip()
    errors: list[str] = []
    warnings: list[str] = []

    req_dir = root / "tests" / title
    if not req_dir.is_dir():
        print(f"[ERROR] 需求目录不存在：{req_dir}")
        return 1

    archive_dir = root / "docs" / "knowledge-base" / "06-archive" / title
    if not archive_dir.is_dir():
        print(f"[ERROR] 归档目录不存在：{archive_dir}（请先按模板创建验证归档记录）")
        return 1

    records = sorted(archive_dir.glob("*-test-verification.md"))
    record_path: Path | None = None
    if args.date:
        candidate = archive_dir / f"{args.date}-test-verification.md"
        if candidate.exists():
            record_path = candidate
        else:
            errors.append(f"未找到指定日期的归档记录：{candidate}")
    elif records:
        record_path = records[-1]
    if record_path is None:
        errors.append(f"归档目录中没有 *-test-verification.md：{archive_dir}")

    record_text = ""
    if record_path is not None:
        record_text = read_text(record_path)
        check_headings(record_path, record_text, errors)
        check_placeholders(record_path, record_text, errors)
        check_links(record_path, record_text, errors)
        if not re.search(r"通过|失败|部分通过|未执行", record_text):
            errors.append(f"归档记录未写明验证结论（通过/部分通过/未通过）：{record_path}")

    req_readme = req_dir / "README.md"
    if not req_readme.exists():
        errors.append(f"缺少需求 README：{req_readme}")
    else:
        req_text = read_text(req_readme)
        check_placeholders(req_readme, req_text, errors)
        check_links(req_readme, req_text, errors)
        if record_path is not None:
            record_name = record_path.name
            if record_name not in req_text and "06-archive" not in req_text:
                errors.append(f"需求 README 未回链归档记录：{req_readme}（应包含 {record_name} 或 06-archive 链接）")

    archive_index = root / "docs" / "knowledge-base" / "06-archive" / "README.md"
    if archive_index.exists():
        index_text = read_text(archive_index)
        check_placeholders(archive_index, index_text, errors)
        check_links(archive_index, index_text, errors)
        if title not in index_text:
            warnings.append(f"归档索引未收录需求「{title}」：{archive_index}")
    else:
        warnings.append(f"归档索引不存在：{archive_index}")

    kb_readme = root / "docs" / "knowledge-base" / "README.md"
    if kb_readme.exists() and "06-archive" not in read_text(kb_readme):
        warnings.append(f"知识库导航尚未提及 06-archive：{kb_readme}")

    tests_index = root / "tests" / "README.md"
    if tests_index.exists() and title not in read_text(tests_index):
        warnings.append(f"tests/README.md 未提及需求「{title}」")

    for warning in warnings:
        print(f"[WARN] {warning}")
    for error in errors:
        print(f"[ERROR] {error}")

    if errors:
        print(f"[FAIL] {len(errors)} 个错误，{len(warnings)} 个提示")
        return 1

    print(f"[OK] 归档校验通过：{record_path}")
    if warnings:
        print(f"[OK] 附 {len(warnings)} 个提示（不阻塞）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
