#!/usr/bin/env python3
"""校验 tests 目录结构：按需求标题分目录、API/E2E 分离、case JSON 类型纯净、测试文件存在。

用法：
    python3 scripts/check_tests_layout.py --root <项目根目录> [--strict-cases] [--title "<需求标题>"]

默认检查：
  - tests/ 下每个需求目录（排除 support）必须有 api/ 与 e2e/；
  - api/ 下至少有 1 个 *.test.js；e2e/ 下至少有 1 个 *.spec.js；
  - 若存在 api/cases.json：顶层 type=API、requirementTitle 一致、用例仅 TC-API-* + type=API + 字段完整；
  - 若存在 e2e/cases.json：顶层 type=E2E、requirementTitle 一致、用例仅 TC-E2E-* + type=E2E + 字段完整；
  - 存在 meta.json / test-points.json 时校验模块、测试点编号与回链（所有 testPoints 被引用）；
  - --strict-cases 时要求每个需求目录都提供 cases.json（基线遗留目录可不开）。
退出码：0 通过；1 有错误。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

PRIORITIES = ("P0", "P1", "P2")
DEFAULT_SCENES = ("正向", "异常", "边界", "体验", "兼容")
TP_ID_RE = re.compile(r"^TP-[A-Z0-9]+-\d{2,}$")
CASE_ID_RE = {"API": re.compile(r"^TC-API-\d{3,}$"), "E2E": re.compile(r"^TC-E2E-\d{3,}$")}
DETAIL_FIELDS = {
    "API": [("interface", "接口"), ("request", "请求"), ("expected", "预期")],
    "E2E": [("precondition", "前置"), ("steps", "步骤"), ("expected", "预期")],
}


def as_text(value: Any, *, numbered: bool = False) -> str:
    if value is None:
        return ""
    if isinstance(value, (str, int, float)):
        return str(value).strip()
    if isinstance(value, (list, tuple)):
        items = [as_text(x) for x in value if as_text(x)]
        if numbered:
            cleaned = []
            for i, item in enumerate(items, 1):
                item = re.sub(r"^\s*(?:\d+[.)、]|[-*])\s*", "", item).strip()
                cleaned.append(f"{i}) {item}")
            return "；".join(cleaned)
        return "；".join(items)
    return str(value).strip()


def load_json(path: Path, errors: list[str]) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errors.append(f"JSON 解析失败: {path} -> {exc}")
        return None


def validate_cases_doc(
    doc: Any, fname: str, ctype: str, requirement_title: str | None, scenes: tuple[str, ...], modules: set[str] | None,
    tp_set: set[str] | None, used_tps: set[str], errors: list[str], counts: Counter,
) -> None:
    if not isinstance(doc, dict):
        errors.append(f"{fname} 顶层必须是对象 {{ requirementTitle, type, cases }}")
        return
    if requirement_title is not None and str(doc.get("requirementTitle", "")).strip() != requirement_title:
        errors.append(f"{fname} 的 requirementTitle 与 meta.requirementTitle 不一致")
    if doc.get("type") != ctype:
        errors.append(f"{fname} 的 type 必须是 {ctype!r}，实际 {doc.get('type')!r}")
    cases = doc.get("cases")
    if not isinstance(cases, list):
        errors.append(f"{fname} 缺少 cases 数组")
        return
    for i, c in enumerate(cases):
        if not isinstance(c, dict):
            errors.append(f"{fname} cases[{i}] 必须是对象")
            continue
        cid = str(c.get("id", "")).strip()
        if not CASE_ID_RE[ctype].match(cid):
            errors.append(f"{fname} 用例编号格式错误/类型混放: {cid!r}（{ctype} 应为 TC-{ctype}-001 形式）")
        if c.get("type") != ctype:
            errors.append(f"用例 {cid} 的 type 必须是 {ctype!r}（文件 {fname}）")
            continue
        if modules is not None and str(c.get("module", "")) not in modules:
            errors.append(f"用例 {cid} 的 module 不在 meta.modules 中: {c.get('module')!r}")
        if not str(c.get("title", "")).strip():
            errors.append(f"用例 {cid} 缺少 title")
        if c.get("priority") not in PRIORITIES:
            errors.append(f"用例 {cid} 优先级必须是 P0/P1/P2")
        if c.get("scene") not in scenes:
            errors.append(f"用例 {cid} 的 scene 必须是 {'/'.join(scenes)} 之一")
        ctps = c.get("tps")
        if not isinstance(ctps, list) or not ctps:
            errors.append(f"用例 {cid} 缺少 tps（至少关联一个测试点）")
            ctps = []
        for tp in ctps:
            if tp_set is not None and tp not in tp_set:
                errors.append(f"用例 {cid} 关联了不存在的测试点 {tp!r}")
            used_tps.add(str(tp))
        detail = c.get("detail")
        if not isinstance(detail, dict):
            errors.append(f"用例 {cid} 缺少 detail 对象")
        else:
            for field, label in DETAIL_FIELDS[ctype]:
                if not as_text(detail.get(field), numbered=(ctype == "E2E" and field == "steps")):
                    errors.append(f"用例 {cid} 缺少 detail.{field}（{label}：…）")
        counts[ctype] += 1


def check_test_tags(name: str, api_tests: list[Path], e2e_tests: list[Path], warnings: list[str]) -> dict[str, int]:
    """检查冒烟 / 回归标签：E2E 用 { tag: ... }，API 用测试名前缀。"""
    stats = {"e2e_smoke": 0, "api_smoke": 0}
    for path in e2e_tests:
        for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not re.search(r"\btest\(", line) or "=>" not in line:
                continue
            if "tag:" not in line:
                warnings.append(f"{name}: E2E 用例缺少 tag（{path.name}:{line_no}）")
                continue
            if "@regression" not in line:
                warnings.append(f"{name}: E2E 用例缺少 @regression（{path.name}:{line_no}）")
            if "@smoke" in line:
                stats["e2e_smoke"] += 1
    for path in api_tests:
        for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            match = re.match(r"\s*test\('([^']+)'", line)
            if not match:
                continue
            title = match.group(1)
            if not (title.startswith("[regression]") or title.startswith("[smoke][regression]")):
                warnings.append(f"{name}: API 用例缺少 [regression] / [smoke][regression] 前缀（{path.name}:{line_no}）")
            if title.startswith("[smoke][regression]"):
                stats["api_smoke"] += 1
    return stats


def validate_requirement(req_dir: Path, root: Path, strict_cases: bool, errors: list[str], warnings: list[str]) -> dict[str, Any] | None:
    name = req_dir.name
    api_dir, e2e_dir = req_dir / "api", req_dir / "e2e"
    counts: Counter = Counter()
    if not api_dir.is_dir():
        errors.append(f"{name}: 缺少 api/ 目录")
    if not e2e_dir.is_dir():
        errors.append(f"{name}: 缺少 e2e/ 目录")
    if not api_dir.is_dir() or not e2e_dir.is_dir():
        return None
    api_tests = sorted(api_dir.glob("*.test.js"))
    e2e_tests = sorted(e2e_dir.glob("*.spec.js"))
    if not api_tests:
        errors.append(f"{name}: api/ 下没有 *.test.js 测试文件")
    if not e2e_tests:
        errors.append(f"{name}: e2e/ 下没有 *.spec.js 测试文件")
    tag_stats = check_test_tags(name, api_tests, e2e_tests, warnings)

    # 兼容旧布局误放：api/ 下不应有 spec，e2e/ 下不应有 test.js
    if list(api_dir.glob("*.spec.js")):
        errors.append(f"{name}: api/ 下发现 *.spec.js（E2E 测试应放在 e2e/）")
    if list(e2e_dir.glob("*.test.js")):
        errors.append(f"{name}: e2e/ 下发现 *.test.js（API 测试应放在 api/）")

    meta = None
    meta_path = req_dir / "meta.json"
    if meta_path.exists():
        meta = load_json(meta_path, errors)
    else:
        warnings.append(f"{name}: 缺少 meta.json（遗留目录可忽略；新需求必须提供）")
    requirement_title = None
    scenes: tuple[str, ...] = DEFAULT_SCENES
    modules: set[str] | None = None
    if isinstance(meta, dict):
        requirement_title = str(meta.get("requirementTitle") or meta.get("docTitle") or "").strip() or None
        if requirement_title is None:
            errors.append(f"{name}: meta.requirementTitle/docTitle 不能为空")
        elif requirement_title != name:
            warnings.append(f"{name}: 目录名与 meta.requirementTitle {requirement_title!r} 不一致（若使用版本/日期后缀可忽略）")
        scenes = tuple(meta.get("sceneTags") or DEFAULT_SCENES)
        mods = meta.get("modules")
        if isinstance(mods, list) and mods:
            modules = {str(m.get("name", "")).strip() for m in mods if isinstance(m, dict) and str(m.get("name", "")).strip()}
        else:
            errors.append(f"{name}: meta.modules 必须是非空数组")

    # 测试点：优先按需求目录同名读取；存在则校验回链
    tp_set: set[str] | None = None
    tp_path = root / "test-points" / name / "test-points.json"
    if tp_path.exists():
        tp_doc = load_json(tp_path, errors)
        if isinstance(tp_doc, dict) and isinstance(tp_doc.get("testPoints"), list):
            ids = [str(tp.get("id", "")).strip() for tp in tp_doc["testPoints"] if isinstance(tp, dict)]
            if len(ids) != len(set(ids)):
                errors.append(f"{name}: test-points.json 存在重复测试点编号")
            for tp in tp_doc["testPoints"]:
                if isinstance(tp, dict):
                    tid = str(tp.get("id", ""))
                    if not TP_ID_RE.match(tid):
                        errors.append(f"{name}: 测试点编号格式错误 {tid!r}")
                    if modules is not None and str(tp.get("module", "")) not in modules:
                        errors.append(f"{name}: 测试点 {tid} 的 module 不在 meta.modules 中")
                    if tp.get("priority") not in PRIORITIES:
                        errors.append(f"{name}: 测试点 {tid} 优先级必须是 P0/P1/P2")
            tp_set = set(ids)
        else:
            errors.append(f"{name}: test-points.json 结构错误（应为 {{ requirementTitle, testPoints: [...] }}）")

    used_tps: set[str] = set()
    api_cases = api_dir / "cases.json"
    e2e_cases = e2e_dir / "cases.json"
    if not api_cases.exists():
        (errors if strict_cases else warnings).append(f"{name}: api/cases.json 不存在（API 用例 JSON）")
    else:
        doc = load_json(api_cases, errors)
        validate_cases_doc(doc, f"{name}/api/cases.json", "API", requirement_title, scenes, modules, tp_set, used_tps, errors, counts)
    if not e2e_cases.exists():
        (errors if strict_cases else warnings).append(f"{name}: e2e/cases.json 不存在（E2E 用例 JSON）")
    else:
        doc = load_json(e2e_cases, errors)
        validate_cases_doc(doc, f"{name}/e2e/cases.json", "E2E", requirement_title, scenes, modules, tp_set, used_tps, errors, counts)
    if tp_set is not None and (api_cases.exists() or e2e_cases.exists()):
        unused = sorted(tp_set - used_tps)
        if unused:
            errors.append(f"{name}: 以下测试点未被任何用例引用: {unused}")

    return {
        "name": name,
        "api_tests": [p.name for p in api_tests],
        "e2e_tests": [p.name for p in e2e_tests],
        "has_cases": api_cases.exists() and e2e_cases.exists(),
        "api_cases": counts.get("API", 0),
        "e2e_cases": counts.get("E2E", 0),
        "test_points": len(tp_set) if tp_set is not None else 0,
        "smoke": tag_stats,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="校验 tests 目录：按需求标题分目录、API/E2E 分离、case JSON 与测试文件")
    parser.add_argument("--root", default=".", help="项目根目录（含 tests/、test-points/）")
    parser.add_argument("--title", default=None, help="只校验指定需求标题目录")
    parser.add_argument("--strict-cases", action="store_true", help="要求每个需求目录都必须有 api/cases.json 与 e2e/cases.json（基线遗留目录可不加）")
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()
    tests_root = root / "tests"
    if not tests_root.is_dir():
        print(f"[FAIL] 找不到 tests 目录: {tests_root}", file=sys.stderr)
        return 1

    req_dirs = sorted(p for p in tests_root.iterdir() if p.is_dir() and p.name not in ("support", "node_modules", ".git"))
    if args.title:
        req_dirs = [p for p in req_dirs if p.name == args.title]
        if not req_dirs:
            print(f"[FAIL] tests/ 下找不到需求目录: {args.title}", file=sys.stderr)
            return 1
    if not req_dirs:
        print("[FAIL] tests/ 下没有需求目录", file=sys.stderr)
        return 1

    errors: list[str] = []
    warnings: list[str] = []
    summaries = []
    for req_dir in req_dirs:
        info = validate_requirement(req_dir, root, args.strict_cases, errors, warnings)
        if info:
            summaries.append(info)

    for w in warnings:
        print(f"[WARN] {w}")
    if errors:
        print("[FAIL] tests 目录校验失败:", file=sys.stderr)
        for e in errors:
            print(f" - {e}", file=sys.stderr)
        return 1

    print(f"[OK] tests 目录校验通过：{len(summaries)} 个需求目录")
    for s in summaries:
        cases_info = f"API cases {s['api_cases']} / E2E cases {s['e2e_cases']}" if s["has_cases"] else "无 cases.json（基线/遗留）"
        print(
            f"  - {s['name']}: API tests {len(s['api_tests'])} ({', '.join(s['api_tests'])}) | "
            f"E2E tests {len(s['e2e_tests'])} ({', '.join(s['e2e_tests'])}) | {cases_info} | 测试点 {s['test_points']} | "
            f"冒烟 {s['smoke']['api_smoke']} API + {s['smoke']['e2e_smoke']} E2E"
        )
    print("[提示] 目录校验只检查结构与 JSON 契约；请继续运行 npm run test:api 与 npm run test:e2e 验证可执行测试。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
