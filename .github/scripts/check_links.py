"""Verifica se os links relativos entre arquivos Markdown apontam para arquivos existentes."""

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)\)")

errors = []
for md in ROOT.rglob("*.md"):
    if "node_modules" in md.parts:
        continue
    for target in LINK.findall(md.read_text(encoding="utf-8")):
        if re.match(r"^[a-z]+:", target) or target.startswith("#"):
            continue
        path = target.split("#", 1)[0]
        if path and not (md.parent / path).exists():
            errors.append(f"{md.relative_to(ROOT)}: link quebrado -> {target}")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print("Links internos OK")
