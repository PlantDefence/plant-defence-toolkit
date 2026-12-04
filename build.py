#!/usr/bin/env python3
"""Build each Plant Defence Toolkit module into one self-contained HTML file.

src/<module>/template.html   page skeleton with /*__CSS__*/, /*__VENDOR__*/ and /*__JS__*/ markers
src/<module>/styles.css      styles
src/<module>/vendor/*.js     third-party libraries, inlined in file-name order (optional)
src/<module>/js/*.js         module scripts, concatenated in file-name order
-> <module>.html in the repository root
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent


def concat(folder: pathlib.Path) -> str:
    if not folder.is_dir():
        return ""
    return "\n".join(f"/* ---- {f.name} ---- */\n" + f.read_text(encoding="utf-8")
                     for f in sorted(folder.glob("*.js")))


def build(module: str) -> pathlib.Path:
    src = ROOT / "src" / module
    template = (src / "template.html").read_text(encoding="utf-8")
    css = (src / "styles.css").read_text(encoding="utf-8")
    vendor = concat(src / "vendor")
    js = concat(src / "js")
    for name, code in (("vendor", vendor), ("js", js)):
        if "</script" in code.lower():
            sys.exit(f"{module}: {name} code contains '</script', which would end the inline block")
    out = (template.replace("/*__CSS__*/", css)
                   .replace("/*__VENDOR__*/", vendor)
                   .replace("/*__JS__*/", js))
    # The page must not load anything from outside itself.
    if re.search(r"<script[^>]+\bsrc\s*=", out, re.I) or re.search(r'<link[^>]+href\s*=\s*"(?!data:)', out, re.I):
        sys.exit(f"{module}: external script or link reference found")
    target = ROOT / f"{module}.html"
    target.write_text(out, encoding="utf-8")
    return target


if __name__ == "__main__":
    modules = sys.argv[1:] or [p.name for p in (ROOT / "src").iterdir() if p.is_dir()]
    for m in modules:
        t = build(m)
        print(f"built {t.relative_to(ROOT)} ({t.stat().st_size:,} bytes)")
