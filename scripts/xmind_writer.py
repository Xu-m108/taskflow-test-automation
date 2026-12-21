#!/usr/bin/env python3
"""Minimal Xmind (Zen / 2020+) writer.

Xmind 文件本质是一个 ZIP 包，现代版本读取其中的 content.json / metadata.json / manifest.json。
本脚本只用 Python 标准库，不依赖 Xmind 客户端或第三方包。

作为模块使用：
    from xmind_writer import write_xmind, write_xmind_sheets
    write_xmind("out.xmind", sheet_title="...", root_title="...", branches=[...])
    write_xmind_sheets("out.xmind", sheets=[{"sheetTitle": "...", "rootTitle": "...", "branches": [...]}])

作为命令行工具（JSON 大纲 → .xmind）：
    python3 scripts/xmind_writer.py outline.json out.xmind

JSON 大纲格式（单 Sheet）：
{
  "sheetTitle": "画布标题",
  "rootTitle": "中心主题",
  "rootNotes": "可选备注",
  "branches": [
    {
      "title": "分支主题",
      "labels": ["P0", "✅ 已覆盖"],
      "notes": "备注（可选）",
      "children": [ { "title": "子主题", "children": [] } ]
    }
  ]
}

多 Sheet 格式：把上面的对象放进 `"sheets": [ ... ]` 数组。
"""

from __future__ import annotations

import json
import sys
import uuid
import zipfile
from pathlib import Path
from typing import Any


def _new_id() -> str:
    return uuid.uuid4().hex


def _to_topic(node: dict[str, Any]) -> dict[str, Any]:
    """把简单节点字典转换为 Xmind 主题节点。"""
    title = str(node.get("title", "")).strip()
    if not title:
        raise ValueError("主题标题不能为空")

    topic: dict[str, Any] = {
        "id": str(node.get("id") or _new_id()),
        "class": "topic",
        "title": title,
    }

    labels = [str(x) for x in node.get("labels", []) if str(x).strip()]
    if labels:
        topic["labels"] = labels

    notes = node.get("notes")
    if notes:
        topic["notes"] = {"plain": {"content": str(notes)}}

    children = node.get("children") or []
    if children:
        topic["children"] = {"attached": [_to_topic(child) for child in children]}

    return topic


def _build_sheet(sheet: dict[str, Any]) -> tuple[dict[str, Any], str]:
    """把 {sheetTitle, rootTitle, branches, rootNotes} 转换为一个 Xmind sheet。"""
    sheet_id = _new_id()
    root_topic: dict[str, Any] = {
        "id": _new_id(),
        "class": "topic",
        "title": str(sheet["rootTitle"]),
        "structureClass": "org.xmind.ui.logic.right",
    }
    if sheet.get("rootNotes"):
        root_topic["notes"] = {"plain": {"content": str(sheet["rootNotes"])}}
    branches = sheet.get("branches") or []
    if branches:
        root_topic["children"] = {"attached": [_to_topic(b) for b in branches]}

    return (
        {
            "id": sheet_id,
            "class": "sheet",
            "title": str(sheet.get("sheetTitle") or "画布"),
            "rootTopic": root_topic,
            "topicPositioning": "fixed",
            "topicOverlapping": "overlap",
            "extensions": [],
        },
        sheet_id,
    )


def _build_metadata(active_sheet_id: str) -> dict[str, Any]:
    return {
        "modifier": "",
        "dataStructureVersion": "2",
        "creator": {"name": "TaskFlow Xmind Writer", "version": "1.0"},
        "layoutEngineVersion": "3",
        "activeSheetId": active_sheet_id,
    }


def _build_manifest() -> dict[str, Any]:
    entries = {
        name: {"media-type": "application/json"}
        for name in ("content.json", "metadata.json", "manifest.json")
    }
    return {"file-entries": entries}


def write_xmind_sheets(output_path: str | Path, sheets: list[dict[str, Any]]) -> Path:
    """生成多 Sheet 的 Xmind Zen 格式 .xmind 文件，返回输出路径。"""
    if not sheets:
        raise ValueError("至少需要一个 sheet")

    content: list[dict[str, Any]] = []
    sheet_ids: list[str] = []
    for sheet in sheets:
        built, sheet_id = _build_sheet(sheet)
        content.append(built)
        sheet_ids.append(sheet_id)

    metadata = _build_metadata(sheet_ids[0])
    manifest = _build_manifest()

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("content.json", json.dumps(content, ensure_ascii=False, indent=2))
        zf.writestr("metadata.json", json.dumps(metadata, ensure_ascii=False, indent=2))
        zf.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    return out


def write_xmind(
    output_path: str | Path,
    *,
    sheet_title: str,
    root_title: str,
    branches: list[dict[str, Any]],
    root_notes: str | None = None,
) -> Path:
    """生成单 Sheet 的 .xmind 文件（write_xmind_sheets 的便捷封装）。"""
    return write_xmind_sheets(
        output_path,
        [
            {
                "sheetTitle": sheet_title,
                "rootTitle": root_title,
                "branches": branches,
                "rootNotes": root_notes,
            }
        ],
    )


def _normalize_sheets(data: dict[str, Any]) -> list[dict[str, Any]]:
    if isinstance(data.get("sheets"), list):
        return data["sheets"]
    return [
        {
            "sheetTitle": data.get("sheetTitle") or "画布",
            "rootTitle": data.get("rootTitle") or "中心主题",
            "branches": data.get("branches") or [],
            "rootNotes": data.get("rootNotes"),
        }
    ]


def _main(argv: list[str]) -> int:
    if len(argv) != 3:
        print("用法: python3 scripts/xmind_writer.py <outline.json> <output.xmind>", file=sys.stderr)
        return 2

    outline_path, output_path = Path(argv[1]), Path(argv[2])
    data = json.loads(outline_path.read_text(encoding="utf-8"))
    out = write_xmind_sheets(output_path, _normalize_sheets(data))
    print(f"已生成: {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(_main(sys.argv))
