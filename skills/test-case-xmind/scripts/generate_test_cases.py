#!/usr/bin/env python3
"""spec.json → Xmind 测试用例（.xmind）+ test-points-draft.md + 完整校验。

用法（推荐：读取 tests/<需求标题>/ 下的按需求拆分 JSON）：
    python3 scripts/generate_test_cases.py \
      --tests-dir "tests/<需求标题>" \
      --test-points-json "test-points/<需求标题>/test-points.json" \
      --test-points-md "test-points/<需求标题>/test-points.md"

    读取：
        tests/<需求标题>/meta.json
        tests/<需求标题>/api/cases.json      （仅 API 用例）
        tests/<需求标题>/e2e/cases.json      （仅 E2E 用例）
        test-points/<需求标题>/test-points.json
    输出：
        test-cases/<需求标题>/exports/<xmindName>（默认 out-dir = <project>/test-cases/<需求标题>）
        test-points/<需求标题>/test-points.md

兼容旧用法：
    --req-dir test-cases/<需求标题>（读取 json/{meta,api-cases,e2e-cases}.json）
    --spec spec.json --out-dir out --xmind-name "需求名-测试用例.xmind"

输出：
    <out-dir>/exports/<xmindName>          Xmind 测试用例（3 个工作表）
    --test-points-md 指定的 Markdown      测试点文档（默认 <out-dir>/test-points-draft.md）

仅使用 Python 3 标准库，依赖同目录的 xmind_writer.py。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from xmind_writer import write_xmind_sheets  # noqa: E402

PRIORITIES = ("P0", "P1", "P2")
DEFAULT_SCENES = ("正向", "异常", "边界", "体验", "兼容")
TP_ID_RE = re.compile(r"^TP-[A-Z0-9]+-\d{2,}$")
CASE_ID_RE = {"API": re.compile(r"^TC-API-\d{3,}$"), "E2E": re.compile(r"^TC-E2E-\d{3,}$")}
DETAIL_FIELDS = {
    "API": [("interface", "接口"), ("request", "请求"), ("expected", "预期")],
    "E2E": [("precondition", "前置"), ("steps", "步骤"), ("expected", "预期")],
}
LINK_PREFIX = "关联测试点："
DEFAULT_PRIORITY_RULE = (
    "全局规则、P0 功能的主路径与关键校验、既有核心回归为 P0；"
    "P0 功能的次要场景、P1 功能与性能基线为 P1；P2 功能、兼容性与可访问性为 P2"
)


class SpecError(Exception):
    pass


# ---------- 基础工具 ----------


def as_text(value: Any, *, numbered: bool = False) -> str:
    """把字符串或字符串列表规范成单个可读文本（列表以；连接，可按需自动编号）。"""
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


def tps_text(case: dict[str, Any]) -> str:
    return "、".join(case["tps"])


def load_spec(path: Path) -> dict[str, Any]:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise SpecError(f"找不到 spec 文件: {path}") from exc
    except json.JSONDecodeError as exc:
        raise SpecError(f"spec.json 不是合法 JSON: {exc}") from exc


def _read_json(path: Path, label: str, errors: list[str]) -> Any:
    if not path.exists():
        errors.append(f"缺少文件: {path}（{label}）")
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errors.append(f"{label} 不是合法 JSON: {path} -> {exc}")
        return None


def _assemble_requirement_spec(
    meta: Any, tp_doc: Any, api_doc: Any, e2e_doc: Any, api_name: str, e2e_name: str
) -> dict[str, Any]:
    errors: list[str] = []
    if not isinstance(meta, dict):
        errors.append("meta.json 顶层必须是对象")
        meta = {}
    requirement_title = str(meta.get("requirementTitle") or meta.get("docTitle") or "").strip()
    if not requirement_title:
        errors.append("meta.requirementTitle（或 docTitle）不能为空")

    if not isinstance(tp_doc, dict) or not isinstance(tp_doc.get("testPoints"), list):
        errors.append("test-points.json 必须是 { requirementTitle, testPoints: [...] } 结构")
        test_points = []
    else:
        test_points = tp_doc["testPoints"]
        if str(tp_doc.get("requirementTitle", "")).strip() != requirement_title:
            errors.append("test-points.json 的 requirementTitle 与 meta.requirementTitle 不一致")

    cases: list[dict[str, Any]] = []
    for ctype, doc, fname in (("API", api_doc, api_name), ("E2E", e2e_doc, e2e_name)):
        if not isinstance(doc, dict) or not isinstance(doc.get("cases"), list):
            errors.append(f"{fname} 必须是 {{ requirementTitle, type: \"{ctype}\", cases: [...] }} 结构")
            continue
        if str(doc.get("requirementTitle", "")).strip() != requirement_title:
            errors.append(f"{fname} 的 requirementTitle 与 meta.requirementTitle 不一致")
        if doc.get("type") != ctype:
            errors.append(f"{fname} 的 type 必须是 {ctype!r}，实际 {doc.get('type')!r}")
        for c in doc["cases"]:
            if isinstance(c, dict):
                cases.append(c)

    if errors:
        raise SpecError("按需求拆分 JSON 一致性校验失败:\n - " + "\n - ".join(errors))
    return {"meta": meta, "testPoints": test_points, "cases": cases}


def load_tests_dir(tests_dir: Path, test_points_json: Path) -> dict[str, Any]:
    """读取 tests/<需求标题>/ 下的拆分 JSON：meta.json + api/cases.json + e2e/cases.json + test-points.json。"""
    errors: list[str] = []
    meta = _read_json(tests_dir / "meta.json", "tests/<需求标题>/meta.json", errors)
    tp_doc = _read_json(test_points_json, "test-points.json", errors)
    api_doc = _read_json(tests_dir / "api" / "cases.json", "tests/<需求标题>/api/cases.json", errors)
    e2e_doc = _read_json(tests_dir / "e2e" / "cases.json", "tests/<需求标题>/e2e/cases.json", errors)
    if errors:
        raise SpecError("tests 需求目录 JSON 读取失败:\n - " + "\n - ".join(errors))
    return _assemble_requirement_spec(meta, tp_doc, api_doc, e2e_doc, "api/cases.json", "e2e/cases.json")


def load_requirement_dir(req_dir: Path, test_points_json: Path) -> dict[str, Any]:
    """兼容旧布局：读取 test-cases/<需求标题>/json/{meta.json,api-cases.json,e2e-cases.json} + test-points.json。"""
    errors: list[str] = []
    json_dir = req_dir / "json"
    meta = _read_json(json_dir / "meta.json", "meta.json", errors)
    tp_doc = _read_json(test_points_json, "test-points.json", errors)
    api_doc = _read_json(json_dir / "api-cases.json", "api-cases.json", errors)
    e2e_doc = _read_json(json_dir / "e2e-cases.json", "e2e-cases.json", errors)
    if errors:
        raise SpecError("旧版按需求拆分 JSON 读取失败:\n - " + "\n - ".join(errors))
    return _assemble_requirement_spec(meta, tp_doc, api_doc, e2e_doc, "api-cases.json", "e2e-cases.json")


# ---------- 数据校验 ----------


def validate_spec(spec: dict[str, Any]) -> tuple[list[dict], list[dict]]:
    errors: list[str] = []
    if not isinstance(spec, dict):
        raise SpecError("spec 顶层必须是对象")

    meta = spec.get("meta")
    if not isinstance(meta, dict):
        raise SpecError("缺少 meta 对象")
    for key in ("docTitle", "version"):
        if not str(meta.get(key, "")).strip():
            errors.append(f"meta.{key} 不能为空")

    modules = meta.get("modules")
    if not isinstance(modules, list) or not modules:
        raise SpecError("meta.modules 必须是非空数组，定义模块顺序")
    module_names: list[str] = []
    for i, m in enumerate(modules):
        if not isinstance(m, dict) or not str(m.get("name", "")).strip():
            errors.append(f"meta.modules[{i}] 缺少 name")
            continue
        module_names.append(str(m["name"]).strip())
    if len(module_names) != len(set(module_names)):
        errors.append("meta.modules 存在重复模块名")
    module_set = set(module_names)
    scenes = tuple(meta.get("sceneTags") or DEFAULT_SCENES)

    tps = spec.get("testPoints")
    if not isinstance(tps, list) or not tps:
        errors.append("testPoints 必须是非空数组")
        tps = []
    tp_ids: list[str] = []
    for i, tp in enumerate(tps):
        if not isinstance(tp, dict):
            errors.append(f"testPoints[{i}] 必须是对象")
            continue
        tp_id = str(tp.get("id", "")).strip()
        tp_ids.append(tp_id)
        if not TP_ID_RE.match(tp_id):
            errors.append(f"测试点编号格式错误: {tp_id!r}（应类似 TP-R1-01）")
        if str(tp.get("module", "")) not in module_set:
            errors.append(f"测试点 {tp_id} 的 module 不在 meta.modules 中: {tp.get('module')!r}")
        if not str(tp.get("point", "")).strip():
            errors.append(f"测试点 {tp_id} 缺少 point")
        if tp.get("priority") not in PRIORITIES:
            errors.append(f"测试点 {tp_id} 优先级必须是 P0/P1/P2")
        if not str(tp.get("layer", "")).strip():
            errors.append(f"测试点 {tp_id} 缺少 layer（建议类型，如 API / E2E / API+E2E）")
    if len(tp_ids) != len(set(tp_ids)):
        errors.append("测试点编号重复")
    tp_set = set(tp_ids)

    cases = spec.get("cases")
    if not isinstance(cases, list) or not cases:
        errors.append("cases 必须是非空数组")
        cases = []
    case_ids: list[str] = []
    used_tps: set[str] = set()
    for i, c in enumerate(cases):
        if not isinstance(c, dict):
            errors.append(f"cases[{i}] 必须是对象")
            continue
        cid = str(c.get("id", "")).strip()
        case_ids.append(cid)
        ctype = c.get("type")
        if ctype not in ("API", "E2E"):
            errors.append(f"用例 {cid or i} 的 type 必须是 API 或 E2E")
            continue
        if not CASE_ID_RE[ctype].match(cid):
            errors.append(f"用例编号格式错误: {cid!r}（{ctype} 应为 TC-{ctype}-001 形式）")
        if str(c.get("module", "")) not in module_set:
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
            if tp not in tp_set:
                errors.append(f"用例 {cid} 关联了不存在的测试点 {tp!r}")
            used_tps.add(tp)
        detail = c.get("detail")
        if not isinstance(detail, dict):
            errors.append(f"用例 {cid} 缺少 detail 对象")
            continue
        for field, label in DETAIL_FIELDS[ctype]:
            text = as_text(detail.get(field), numbered=(ctype == "E2E" and field == "steps"))
            if not text:
                errors.append(f"用例 {cid} 缺少 detail.{field}（{label}：…）")

    if len(case_ids) != len(set(case_ids)):
        errors.append("用例编号重复")
    unused = sorted(tp_set - used_tps)
    if unused:
        errors.append(f"以下测试点没有被任何用例引用（请补用例，或不要放进 testPoints）: {unused}")
    if errors:
        raise SpecError("spec 校验失败:\n - " + "\n - ".join(errors))

    # 标准化输出，确保下游拿到规范文本
    normalized: list[dict[str, Any]] = []
    for c in cases:
        ctype = c["type"]
        detail = c["detail"]
        info: dict[str, Any] = {}
        for field, _label in DETAIL_FIELDS[ctype]:
            info[field] = as_text(detail.get(field), numbered=(ctype == "E2E" and field == "steps"))
        normalized.append({**c, "detail": info})
    return tps, normalized


# ---------- Xmind 内容构建 ----------


def detail_children(case: dict[str, Any]) -> list[tuple[str, str]]:
    ctype = case["type"]
    return [(label, case["detail"][field]) for field, label in DETAIL_FIELDS[ctype]]


def case_children(case: dict[str, Any]) -> list[str]:
    return [f"{label}：{value}" for label, value in detail_children(case)] + [f"{LINK_PREFIX}{tps_text(case)}"]


def case_notes(case: dict[str, Any], meta: dict[str, Any]) -> str:
    lines = [
        f"{LINK_PREFIX}{tps_text(case)}",
        f"来源：《{meta.get('docTitle', '')}》{meta.get('version', '')} / {case['module']}",
        f"编号：{case['id']} ｜ 优先级：{case['priority']} ｜ 类型：{case['type']} ｜ 场景：{case['scene']}",
        "详情：",
    ]
    for label, value in detail_children(case):
        lines.append(f"- {label}：{value}")
    return "\n".join(lines)


def case_topic(case: dict[str, Any], meta: dict[str, Any]) -> dict[str, Any]:
    return {
        "title": f"{case['id']} {case['title']}",
        "labels": [case["priority"], case["type"], case["scene"]],
        "notes": case_notes(case, meta),
        "children": [{"title": child} for child in case_children(case)],
    }


def priority_line(counter: Counter) -> str:
    return f"P0 {counter.get('P0', 0)} / P1 {counter.get('P1', 0)} / P2 {counter.get('P2', 0)}"


def build_overview(meta: dict[str, Any], tps: list[dict], api: list[dict], e2e: list[dict]) -> dict[str, Any]:
    total = len(api) + len(e2e)
    api_p = Counter(c["priority"] for c in api)
    e2e_p = Counter(c["priority"] for c in e2e)
    module_order = [str(m["name"]).strip() for m in meta["modules"]]
    module_stats: dict[str, dict[str, Counter]] = defaultdict(lambda: {"API": Counter(), "E2E": Counter()})
    for typ, cases in (("API", api), ("E2E", e2e)):
        for c in cases:
            module_stats[c["module"]][typ][c["priority"]] += 1

    module_children = []
    for module in module_order:
        a = module_stats[module]["API"]
        e = module_stats[module]["E2E"]
        a_total, e_total = sum(a.values()), sum(e.values())
        module_children.append(
            {
                "title": f"{module}（共 {a_total + e_total} 个：API {a_total} / E2E {e_total}）",
                "notes": f"API：{priority_line(a)}\nE2E：{priority_line(e)}",
            }
        )

    usage = [
        "本文件共有 3 个工作表：总览（当前页）/ API 测试用例 / E2E 测试用例；总览不含用例详情，请切换窗口底部的工作表标签查看用例",
        "API 用例在「API 测试用例」工作表（Sheet 2），E2E 用例在「E2E 测试用例」工作表（Sheet 3）；两张表均按模块分组",
        "用例节点标签固定顺序：[优先级 P0/P1/P2] [类型 API/E2E] [场景：正向/异常/边界/体验/兼容]",
        "API 用例右侧固定 4 个子节点：接口 / 请求 / 预期 / 关联测试点",
        "E2E 用例右侧固定 4 个子节点：前置 / 步骤 / 预期 / 关联测试点",
        "每个用例节点的备注（Notes）也保存了完整详情与关联测试点；即使分支折叠，也可通过备注查看",
        "Xmind 打开大图时会自动缩放到全局：可放大查看，或点击某个用例节点；若子节点被折叠，点击分支末端的展开按钮，或右键主题 → 展开分支",
    ]

    assumptions = [str(a).strip() for a in (meta.get("assumptions") or []) if str(a).strip()]
    source_children = [
        f"来源：《{meta.get('docTitle', '')}》{meta.get('version', '')}"
        + (f"（{meta.get('docDate')}，{meta.get('author')}，{meta.get('status')}）" if (meta.get("docDate") or meta.get("author") or meta.get("status")) else ""),
    ]
    if meta.get("url"):
        source_children.append(f"文档链接：{meta['url']}")
    source_children.append(f"范围：{str(meta.get('scope') or '见文档').strip()}")
    source_children.append(f"不包含：{str(meta.get('outOfScope') or '无').strip()}")
    for i, a in enumerate(assumptions, 1):
        source_children.append(f"假设 {i}：{a}")
    if meta.get("notes"):
        for note in (meta["notes"] if isinstance(meta["notes"], list) else [meta["notes"]]):
            if str(note).strip():
                source_children.append(str(note).strip())

    def p_line(counter: Counter) -> str:
        return priority_line(counter)

    return {
        "sheetTitle": "总览",
        "rootTitle": f"《{meta.get('docTitle', '需求')}》测试用例（{total} 个）",
        "rootNotes": (
            f"来源：《{meta.get('docTitle', '')}》{meta.get('version', '')}\n"
            + (f"链接：{meta['url']}\n" if meta.get("url") else "")
            + f"共 {total} 个测试用例：API {len(api)} 个 / E2E {len(e2e)} 个；测试点文档 {len(tps)} 个（不生成 Xmind，见 test-points/<需求标题>/test-points.md）。\n"
            "请切换底部工作表「API 测试用例」「E2E 测试用例」查看详情。"
        ),
        "branches": [
            {"title": "使用说明（先看这里）", "labels": ["必读"], "children": [{"title": x} for x in usage]},
            {
                "title": "统计",
                "labels": ["用例统计"],
                "children": [
                    {"title": f"用例总数：{total}（API {len(api)} / E2E {len(e2e)}）"},
                    {"title": f"API 用例：{len(api)} 个（{p_line(api_p)}）"},
                    {"title": f"E2E 用例：{len(e2e)} 个（{p_line(e2e_p)}）"},
                    {"title": f"测试点：{len(tps)} 个（TP-xx，测试点文档不生成 Xmind，见 test-points/<需求标题>/test-points.md）"},
                    {"title": f"业务模块：{len(module_order)} 个"},
                ],
            },
            {"title": "模块索引", "labels": [f"{len(module_order)} 个模块"], "children": module_children},
            {
                "title": "标签与编号说明",
                "labels": ["必读"],
                "children": [
                    {"title": "优先级（必填单选）：P0 核心主流程与关键校验 / P1 重要规则与体验 / P2 改进项或较低风险"},
                    {"title": f"优先级判定规则：{str(meta.get('priorityRule') or DEFAULT_PRIORITY_RULE).strip()}"},
                    {"title": "类型（必填单选）：API = 接口/契约/数据边界；E2E = 浏览器端用户旅程/交互"},
                    {"title": "场景（必填单选）：" + " / ".join(meta.get("sceneTags") or DEFAULT_SCENES)},
                    {"title": "编号：API 用例 TC-API-001 起；E2E 用例 TC-E2E-001 起；测试点 TP-<模块代码>-01 起"},
                    {"title": "每个用例强制且仅有一个优先级标签 + 一个类型标签；标签顺序：[优先级][类型][场景]"},
                    {"title": "每个用例 4 个子节点：API=接口/请求/预期/关联测试点；E2E=前置/步骤/预期/关联测试点；备注含相同完整详情"},
                ],
            },
            {"title": "来源、范围与假设", "labels": ["范围"], "children": [{"title": x} for x in source_children]},
        ],
    }


def build_type_sheet(cases: list[dict], typ: str, meta: dict[str, Any]) -> dict[str, Any]:
    module_order = [str(m["name"]).strip() for m in meta["modules"]]
    grouped: dict[str, list[dict]] = defaultdict(list)
    for c in cases:
        grouped[c["module"]].append(c)

    branches = []
    for module in module_order:
        items = grouped.get(module, [])
        if not items:
            continue
        branches.append(
            {
                "title": f"{module}（{len(items)} 个）",
                "labels": [typ],
                "children": [case_topic(c, meta) for c in items],
            }
        )

    detail_tip = (
        "每个 API 用例节点带 3 个标签 [优先级][API][场景]，右侧固定 4 个子节点：接口 / 请求 / 预期 / 关联测试点；备注中也有完整详情。"
        if typ == "API"
        else "每个 E2E 用例节点带 3 个标签 [优先级][E2E][场景]，右侧固定 4 个子节点：前置 / 步骤 / 预期 / 关联测试点；备注中也有完整详情。"
    )
    return {
        "sheetTitle": f"{typ} 测试用例",
        "rootTitle": f"{typ} 测试用例（{len(cases)} 个）",
        "rootNotes": detail_tip,
        "branches": branches,
    }


# ---------- 测试点草稿 Markdown ----------


def write_test_points_md(path: Path, meta: dict[str, Any], tps: list[dict], cases: list[dict]) -> None:
    module_order = [str(m["name"]).strip() for m in meta["modules"]]
    refs: dict[str, list[str]] = defaultdict(list)
    for c in cases:
        for tp in c["tps"]:
            refs[tp].append(c["id"])

    lines: list[str] = [
        f"# 《{meta.get('docTitle', '需求')}》测试点草稿（供审查）",
        "",
        f"> 来源：《{meta.get('docTitle', '')}》{meta.get('version', '')}"
        + (f"（{meta.get('docDate')}，{meta.get('author')}，{meta.get('status')}）" if (meta.get("docDate") or meta.get("author") or meta.get("status")) else ""),
    ]
    if meta.get("url"):
        lines.append(f"> 链接：{meta['url']}")
    lines += [
        "> 状态：**测试点草稿，待用户审查确认**。测试点不生成 Xmind，在会话中审查；本文件用于对照与回链（每个测试点均关联到 `TC-API-xxx` / `TC-E2E-xxx`）。",
        "",
        "## 统计",
        "",
        "| 模块 | 测试点数 | P0 | P1 | P2 | 关联用例数（API / E2E） |",
        "| --- | ---: | ---: | ---: | ---: | --- |",
    ]
    for module in module_order:
        items = [tp for tp in tps if tp["module"] == module]
        if not items:
            continue
        p = Counter(tp["priority"] for tp in items)
        case_ids = sorted({cid for tp in items for cid in refs[tp["id"]]})
        a_count = sum(1 for cid in case_ids if cid.startswith("TC-API-"))
        e_count = sum(1 for cid in case_ids if cid.startswith("TC-E2E-"))
        lines.append(f"| {module} | {len(items)} | {p.get('P0', 0)} | {p.get('P1', 0)} | {p.get('P2', 0)} | {len(case_ids)}（{a_count} / {e_count}） |")
    p_all = Counter(tp["priority"] for tp in tps)
    lines.append(
        f"| **合计** | **{len(tps)}** | **{p_all.get('P0', 0)}** | **{p_all.get('P1', 0)}** | **{p_all.get('P2', 0)}** | **{len(cases)}（{sum(1 for c in cases if c['type'] == 'API')} / {sum(1 for c in cases if c['type'] == 'E2E')}）** |"
    )
    lines += ["", "## 测试点明细", ""]
    for module in module_order:
        items = [tp for tp in tps if tp["module"] == module]
        if not items:
            continue
        lines += [f"### {module}", "", "| 编号 | 测试点（验证预期） | 优先级 | 建议类型 | 来源 | 关联用例 |", "| --- | --- | --- | --- | --- | --- |"]
        for tp in items:
            linked = "、".join(sorted(refs[tp["id"]])) or "—"
            lines.append(
                f"| {tp['id']} | {tp['point']} | {tp['priority']} | {tp.get('layer', '')} | {tp.get('source', '')} | {linked} |"
            )
        lines.append("")
    assumptions = [str(a).strip() for a in (meta.get("assumptions") or []) if str(a).strip()]
    if assumptions:
        lines += ["## 假设与待确认", ""]
        for i, a in enumerate(assumptions, 1):
            lines.append(f"{i}. {a}")
        lines.append("")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


# ---------- Xmind 产物校验 ----------


def validate_xmind(path: Path, meta: dict[str, Any], tps: list[dict], cases: list[dict]) -> dict[str, int]:
    with zipfile.ZipFile(path) as zf:
        missing = {"content.json", "metadata.json", "manifest.json"} - set(zf.namelist())
        if missing:
            raise AssertionError(f"xmind 缺少成员: {sorted(missing)}")
        if zf.testzip() is not None:
            raise AssertionError("ZIP 完整性校验失败")
        content = json.loads(zf.read("content.json").decode("utf-8"))
        metadata = json.loads(zf.read("metadata.json").decode("utf-8"))
        manifest = json.loads(zf.read("manifest.json").decode("utf-8"))

    if not isinstance(content, list) or len(content) != 3:
        raise AssertionError("content.json 应包含 3 个 sheet（总览 / API 测试用例 / E2E 测试用例）")
    if [s.get("title") for s in content] != ["总览", "API 测试用例", "E2E 测试用例"]:
        raise AssertionError(f"sheet 标题/顺序不符: {[s.get('title') for s in content]}")
    if len({s.get("id") for s in content}) != 3:
        raise AssertionError("sheet id 不唯一")
    if metadata.get("activeSheetId") != content[0].get("id"):
        raise AssertionError("metadata.activeSheetId 未指向总览")
    for entry in ("content.json", "metadata.json"):
        if entry not in manifest.get("file-entries", {}):
            raise AssertionError(f"manifest 缺少 {entry}")

    api_expected = {c["id"] for c in cases if c["type"] == "API"}
    e2e_expected = {c["id"] for c in cases if c["type"] == "E2E"}
    scenes = tuple(meta.get("sceneTags") or DEFAULT_SCENES)
    stats = {"sheets": 3, "topics": 0, "case_topics": 0, "api_cases": 0, "e2e_cases": 0, "child_nodes": 0}
    seen_ids: list[str] = []

    def check_case(topic: dict[str, Any], sheet_title: str) -> None:
        title = topic.get("title", "")
        cid = title.split()[0] if title.split() else ""
        labels = topic.get("labels") or []
        if len(labels) != 3:
            raise AssertionError(f"用例标签应恰好 3 个 [优先级][类型][场景]: {cid} -> {labels}")
        priority, ctype, scene = labels
        if priority not in PRIORITIES:
            raise AssertionError(f"优先级标签错误: {cid} -> {priority}")
        if ctype not in ("API", "E2E"):
            raise AssertionError(f"类型标签错误: {cid} -> {ctype}")
        if scene not in scenes:
            raise AssertionError(f"场景标签错误: {cid} -> {scene}")
        expected_prefix = "TC-API-" if ctype == "API" else "TC-E2E-"
        if not cid.startswith(expected_prefix):
            raise AssertionError(f"用例编号与类型标签不一致: {title} -> {labels}")
        if (ctype == "API") != (sheet_title == "API 测试用例"):
            raise AssertionError(f"用例出现在错误工作表: {cid} / {sheet_title}")
        seen_ids.append(cid)

        attached = topic.get("children", {}).get("attached", [])
        if len(attached) != 4:
            raise AssertionError(f"用例必须恰好有 4 个详情子节点: {cid} 实际 {len(attached)}")
        labels_expected = ["接口", "请求", "预期"] if ctype == "API" else ["前置", "步骤", "预期"]
        for i, label in enumerate(labels_expected):
            child_title = attached[i].get("title", "")
            if not child_title.startswith(label + "：") or len(child_title) <= len(label) + 1:
                raise AssertionError(f"用例 {cid} 第 {i + 1} 个子节点应以「{label}：」开头且非空: {child_title[:60]!r}")
        if not attached[3].get("title", "").startswith(LINK_PREFIX) or len(attached[3]["title"]) <= len(LINK_PREFIX):
            raise AssertionError(f"用例 {cid} 第 4 个子节点应为「{LINK_PREFIX}TP-xx」")
        notes = topic.get("notes", {}).get("plain", {}).get("content", "")
        if "详情：" not in notes or LINK_PREFIX not in notes:
            raise AssertionError(f"用例 {cid} 的备注缺少完整详情或关联测试点")
        for label in labels_expected:
            if f"{label}：" not in notes:
                raise AssertionError(f"用例 {cid} 的备注缺少「{label}：」详情")
        stats["child_nodes"] += len(attached)

    def walk(topic: dict[str, Any], sheet_title: str) -> None:
        stats["topics"] += 1
        title = topic.get("title", "")
        if title.startswith("TC-"):
            stats["case_topics"] += 1
            check_case(topic, sheet_title)
        for child in topic.get("children", {}).get("attached", []):
            walk(child, sheet_title)

    for sheet in content:
        walk(sheet["rootTopic"], sheet["title"])

    seen_set = set(seen_ids)
    if len(seen_ids) != len(seen_set):
        raise AssertionError("Xmind 中存在重复用例编号")
    if seen_set != api_expected | e2e_expected:
        raise AssertionError(f"用例集合不一致，缺少: {sorted((api_expected | e2e_expected) - seen_set)}")
    stats["api_cases"] = sum(1 for x in seen_ids if x.startswith("TC-API-"))
    stats["e2e_cases"] = sum(1 for x in seen_ids if x.startswith("TC-E2E-"))
    if stats["api_cases"] != len(api_expected) or stats["e2e_cases"] != len(e2e_expected):
        raise AssertionError("API/E2E 用例数量不一致")
    return stats


# ---------- 主流程 ----------


def safe_filename(name: str) -> str:
    name = str(name).strip().replace("/", "-").replace("\\", "-")
    return name if name.lower().endswith(".xmind") else name + ".xmind"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="按需求拆分的 JSON（或旧版 spec.json）→ Xmind 测试用例（带优先级与 API/E2E 标签）+ 测试点文档 + 校验"
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--tests-dir", help="需求测试目录 tests/<需求标题>（读取 meta.json、api/cases.json、e2e/cases.json；推荐）")
    source.add_argument("--req-dir", help="旧布局目录 test-cases/<需求标题>（读取 json/meta.json、api-cases.json、e2e-cases.json；兼容）")
    source.add_argument("--spec", help="旧版单文件 spec.json 路径（兼容）")
    parser.add_argument("--test-points-json", default=None, help="测试点 JSON（test-points/<需求标题>/test-points.json；--tests-dir 模式必填）")
    parser.add_argument("--out-dir", default=None, help="Xmind 产物目录（默认：tests-dir 模式为 <project>/test-cases/<需求标题>；req-dir 模式为 req-dir；spec 模式为 spec 所在目录）")
    parser.add_argument("--xmind-name", default=None, help="Xmind 文件名（默认取 meta.xmindName 或 <需求标题>-测试用例.xmind）")
    parser.add_argument("--test-points-md", default=None, help="测试点 Markdown 输出路径（默认 <out-dir>/test-points-draft.md；按规范指向 test-points/<需求标题>/test-points.md）")
    args = parser.parse_args(argv)

    try:
        if args.tests_dir:
            tests_dir = Path(args.tests_dir).resolve()
            if not args.test_points_json:
                raise SpecError("--tests-dir 模式必须传入 --test-points-json \"test-points/<需求标题>/test-points.json\"")
            tp_json = Path(args.test_points_json).resolve()
            spec = load_tests_dir(tests_dir, tp_json)
            if args.out_dir:
                out_dir = Path(args.out_dir).resolve()
            else:
                # tests/<需求标题> → 项目根/test-cases/<需求标题>
                out_dir = tests_dir.parent.parent / "test-cases" / tests_dir.name
        elif args.req_dir:
            req_dir = Path(args.req_dir).resolve()
            out_dir = Path(args.out_dir).resolve() if args.out_dir else req_dir
            tp_json = Path(args.test_points_json).resolve() if args.test_points_json else req_dir / "json" / "test-points.json"
            spec = load_requirement_dir(req_dir, tp_json)
        else:
            spec_path = Path(args.spec).resolve()
            out_dir = Path(args.out_dir).resolve() if args.out_dir else spec_path.parent
            spec = load_spec(spec_path)
        tps, cases = validate_spec(spec)
    except SpecError as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1

    meta = spec["meta"]
    api = [c for c in cases if c["type"] == "API"]
    e2e = [c for c in cases if c["type"] == "E2E"]
    requirement_title = str(meta.get("requirementTitle") or meta.get("docTitle") or meta.get("requirementId") or "需求").strip()
    xmind_name = safe_filename(args.xmind_name or meta.get("xmindName") or f"{requirement_title}-测试用例.xmind")
    xmind_path = out_dir / "exports" / xmind_name
    tp_md_path = Path(args.test_points_md).resolve() if args.test_points_md else out_dir / "test-points-draft.md"
    tp_md_path.parent.mkdir(parents=True, exist_ok=True)

    sheets = [build_overview(meta, tps, api, e2e), build_type_sheet(api, "API", meta), build_type_sheet(e2e, "E2E", meta)]
    write_xmind_sheets(xmind_path, sheets)

    try:
        stats = validate_xmind(xmind_path, meta, tps, cases)
    except AssertionError as exc:
        print(f"[FAIL] Xmind 产物校验失败: {exc}", file=sys.stderr)
        return 1

    write_test_points_md(tp_md_path, meta, tps, cases)

    api_p = Counter(c["priority"] for c in api)
    e2e_p = Counter(c["priority"] for c in e2e)
    all_p = api_p + e2e_p
    size_kb = xmind_path.stat().st_size / 1024
    print(f"[OK] Xmind: {xmind_path} ({size_kb:.1f} KB)")
    print(f"[OK] 测试点文档: {tp_md_path}（{len(tps)} 个测试点）")
    print(
        f"[OK] 校验通过: {stats['sheets']} 个工作表 / {stats['case_topics']} 个用例节点 / "
        f"{stats['child_nodes']} 个详情子节点 / 共 {stats['topics']} 个主题节点"
    )
    print(
        f"[OK] 用例统计: 合计 {len(cases)}（API {len(api)}：{priority_line(api_p)}；"
        f"E2E {len(e2e)}：{priority_line(e2e_p)}；总计 {priority_line(all_p)}）"
    )
    print("[提示] Xmind 打开后默认停在「总览」；请切换底部工作表「API 测试用例」「E2E 测试用例」查看详情（每个用例 4 个子节点，备注中也有完整详情）。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
