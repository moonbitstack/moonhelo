"""Read and validate the course before writing any pages."""

import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
CONTENT = DOCS / "content"
STYLES = ("function", "type", "annotation", "config", "spec")
LANGS = ("en", "zh")


def read(source):
    path = (CONTENT / source).resolve()
    if not path.is_relative_to(CONTENT) or path.suffix != ".json":
        raise ValueError(f"invalid course source: {source}")
    return json.loads(path.read_text(encoding="utf-8"))


def check(value, message):
    if not value:
        raise ValueError(message)


def pair(value, where):
    check(isinstance(value, dict) and all(
        isinstance(value.get(k), str) and value[k].strip() for k in LANGS
    ), f"{where}: expected en and zh")


def unique(values, where):
    seen = set()
    for key in values:
        check(re.fullmatch(r"[a-zA-Z0-9_-]+", key) and key not in seen,
              f"{where}: invalid or repeated identifier {key!r}")
        seen.add(key)
    return seen


def unique_paths(values, where):
    seen = set()
    for key in values:
        check(re.fullmatch(r"[a-zA-Z0-9_/-]+", key) and key not in seen,
              f"{where}: invalid or repeated path {key!r}")
        seen.add(key)
    return seen


PARADIGMS = read("paradigms.json")


def validate_page(page, patterns):
    path = page["source"]
    pair(page["title"], path)
    pair(page["lead"], path)
    if "paradigm" in page:
        check(page["paradigm"] in PARADIGMS, f"{path}: unknown guide preference")
    ids = ["content", "lab", "lab-source"]
    for section in page["sections"]:
        ids.append(section["id"])
        where = f'{path}#{section["id"]}'
        pair(section["title"], where)
        for pattern in section.get("patterns", []):
            check(pattern in patterns, f"{where}: unknown pattern {pattern}")
        for block in section["blocks"]:
            kind = block["type"]
            if kind == "h3":
                ids.append(block["id"])
            for name in ("text", "title", "note"):
                if name in block:
                    pair(block[name], where)
            for entry in block.get("items", []) + block.get("head", []):
                pair(entry, where)
            for row in block.get("rows", []):
                check(len(row) == len(block["head"]), f"{where}: incomplete row")
                for cell in row:
                    pair(cell, where)
            if kind == "code":
                variants = block["variants"]
                styles = unique([v["style"] for v in variants], where)
                group = block.get("paradigm")
                if group:
                    check(group in PARADIGMS, f"{where}: unknown preference {group}")
                allowed = PARADIGMS[group]["choices"] if group else STYLES
                check(styles and styles.issubset(allowed), f"{where}: invalid API styles")
                for variant in variants:
                    if "hint" in variant:
                        pair(variant["hint"], where)
                if "focus" in block:
                    group = block["focus"]
                    check(group == page.get("paradigm"), f"{where}: unknown code focus")
                    limit = len(variants[0]["code"].splitlines())
                    for option in PARADIGMS[group]["choices"].values():
                        check(all(1 <= n <= limit for n in option["lines"]),
                              f"{where}: focus line outside source")
                check(block.get("default", variants[0]["style"]) in styles,
                      f"{where}: unknown default style")
    unique(ids, path)


def load_course():
    course = read("course.json")
    check(course["version"] == 1, "unsupported course schema")
    patterns = read("patterns.json")["patterns"]
    unique([p["id"] for p in patterns], "patterns")
    course["patterns"] = {p["id"]: p for p in patterns}
    for key in ("title", "lead"):
        pair(course["cover"][key], "cover")
    skins = unique(course["skins"], "skins")
    for key in skins:
        check((DOCS / "assets/skins" / f"{key}.css").is_file(), f"missing skin {key}")
    unique(course["guides"], "guides")
    for key, guide in course["guides"].items():
        pair(guide["name"], key)
        if "export" in guide:
            check(re.fullmatch(r"\w+", guide["export"]), f"invalid export for {key}")
        if guide.get("interactive") or "export" in guide:
            check((DOCS / "assets/guides" / f"{key}.js").is_file(), f"missing guide {key}")

    unique(PARADIGMS, "preferences")
    for key, group in PARADIGMS.items():
        pair(group["title"], key)
        check(unique(group["choices"], key), f"{key}: no choices")
        for choice in group["choices"].values():
            pair(choice["name"], key)
            pair(choice["hint"], key)
    steps = read("steps.json")
    shared = read("examples.json")["sections"]
    unique([example["id"] for example in shared], "shared examples")
    examples = {example["id"]: example["blocks"] for example in shared}
    outputs = ["index"]
    books = {}
    for track in course["tracks"]:
        book_id = track["id"]
        source = track["source"]
        data = read(source)
        check("chapters" in data and "parts" in data, f"{source}: book requires parts and chapters")
        books[book_id] = data
        track["book"] = data
        parts = unique([part["id"] for part in data["parts"]], source)
        unique([entry["slug"] for entry in data["chapters"]], source)
        pages = []
        for entry in data["chapters"]:
            pair(entry["title"], f'{book_id}/{entry["slug"]}')
            pair(entry["blurb"], f'{book_id}/{entry["slug"]}')
            check(entry["part"] in parts, f"{source}: unknown chapter group")
            if entry.get("ready"):
                slug = entry["slug"]
                path = f"books/{book_id}/{slug}.json"
                page = dict(read(path), slug=slug, key=f"{book_id}/{slug}", source=path)
                check(page["num"] == entry["num"], f"{book_id}/{slug}: inconsistent chapter number")
                mode = page.get("mode", "read")
                check(mode in course["guides"], f"{book_id}/{slug}: unknown guide {mode}")
                page["mode"] = mode
                page["guide"] = course["guides"][mode]
                pages.append(page)
        check(isinstance(track.get("mark"), str) and track["mark"], f"{source}: missing mark")
        for key in ("name", "title", "tag"):
            pair(track[key], source)
        check(track["skin"] in skins, f"{source}: unknown skin")
        check(pages, f"{source}: no published pages")
        track["pages"] = pages
        track["href"] = f'{book_id}/{pages[0]["slug"]}.html'
        for page in pages:
            for section in page["sections"]:
                expanded = []
                for block in section["blocks"]:
                    if block["type"] == "example":
                        check(block["key"] in examples, f'{page["source"]}: unknown example')
                        expanded.extend(examples[block["key"]])
                    else:
                        expanded.append(block)
                section["blocks"] = expanded
            validate_page(page, course["patterns"])
            if step := steps.get(page["key"]):
                pair(step, page["source"])
                check(step["section"] in {s["id"] for s in page["sections"]},
                      f'{page["key"]}: unknown first step section')
                page["step"] = step
            outputs.append(page["key"])
    unique_paths(outputs, "output pages")
    anchors = {f'{page["key"]}#{s["id"]}' for track in course["tracks"]
               for page in track["pages"] for s in page["sections"]}
    for key, group in PARADIGMS.items():
        check(group["lesson"] in anchors, f"{key}: missing lesson anchor {group['lesson']}")
    check(steps.keys() <= set(outputs), "unknown page in steps.json")
    for key in ("id", "num"):
        unique([t[key] for t in course["tracks"]], key)
    check("backend" in books, "the cover needs the backend book")
    course["site"] = books["backend"]
    return course
