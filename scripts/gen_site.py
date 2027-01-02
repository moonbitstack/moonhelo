"""Render the course site under docs/ from the content under docs/content/.

One page per chapter, and a cover. Every page carries both languages: each text
node is emitted twice, tagged `data-lang`, and the reader picks one. Every code
sample is emitted once per style it has — function, type, annotation — and the
reader picks one of those too.

Generated HTML is committed, so CI can rerun this and diff it.

Usage: python scripts/gen_site.py [--check]
"""

import argparse
import hashlib
import html
import re
import sys

from course import DOCS, LANGS, PARADIGMS, load_course, read
from plates import drawing

STYLE_LABELS = {
    "function": {"en": "Function", "zh": "函数式"},
    "type": {"en": "View type", "zh": "类式视图"},
    "annotation": {"en": "Annotations", "zh": "注解式"},
    "config": {"en": "Config", "zh": "配置"},
    "spec": {"en": "From a spec", "zh": "描述生成"},
}

KEYWORDS = {
    "async", "break", "catch", "const", "continue", "else", "enum", "extern",
    "false", "fn", "for", "guard", "if", "impl", "import", "in", "is", "let",
    "declare", "as", "where", "match", "mut", "noraise", "open", "priv", "pub", "raise", "return",
    "self", "struct", "suberror", "test", "trait", "true", "try", "type",
    "typealias", "use", "while", "with", "derive",
}


# --------------------------------------------------------------------------
# inline text: `code`, **bold**, [a link](target), and nothing else
# --------------------------------------------------------------------------

TOKEN = re.compile(r"`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)")


def inline(text: str) -> str:
    out, last = [], 0
    for m in TOKEN.finditer(text):
        out.append(html.escape(text[last:m.start()]))
        if m.group(1) is not None:
            out.append(f'<code class="ic">{html.escape(m.group(1))}</code>')
        elif m.group(2) is not None:
            out.append(f"<strong>{html.escape(m.group(2))}</strong>")
        else:
            out.append(
                f'<a href="{html.escape(m.group(4))}">{html.escape(m.group(3))}</a>'
            )
        last = m.end()
    out.append(html.escape(text[last:]))
    return "".join(out)


def bi(node: dict, tag: str = "span", cls: str = "") -> str:
    """The same text in both languages, one of them hidden by the stylesheet."""
    parts = []
    for lang in LANGS:
        text = node.get(lang, "")
        attr = f' class="{cls}"' if cls else ""
        parts.append(
            f'<{tag}{attr} lang="{lang}" data-lang="{lang}">{inline(text)}</{tag}>'
        )
    return "".join(parts)


def raw(node: dict, tag: str, cls: str = "") -> str:
    """Like `bi`, but the text is HTML the content file already wrote."""
    parts = []
    for lang in LANGS:
        attr = f' class="{cls}"' if cls else ""
        parts.append(f'<{tag}{attr} lang="{lang}" data-lang="{lang}">{node.get(lang, "")}</{tag}>')
    return "".join(parts)


# --------------------------------------------------------------------------
# code colouring: a scanner, not a pile of regular expressions
# --------------------------------------------------------------------------

def highlight(code: str, lang: str) -> str:
    if lang == "shell":
        return highlight_shell(code)
    if lang in ("api", "proto"):
        return highlight_spec(code, lang)
    return highlight_moonbit(code)


def highlight_spec(code: str, lang: str) -> str:
    """Keep URL slashes inside strings, even next to a comment."""
    keywords = {
        "proto": {"syntax", "package", "service", "message", "rpc", "returns", "string", "int32"},
        "api": {"type", "service", "get", "post", "int", "string"},
    }[lang]
    tokens = re.compile(r'//[^\n]*|"(?:\\.|[^"\\])*"|\w+|[^\w]', re.UNICODE)
    out = []
    for token in tokens.findall(code):
        if token.startswith("//"):
            out.append(span("c", token))
        elif token.startswith('"'):
            out.append(span("s", token))
        elif token in keywords:
            out.append(span("k", token))
        elif token[0].isupper():
            out.append(span("t", token))
        elif token.isdigit():
            out.append(span("num", token))
        else:
            out.append(html.escape(token))
    return "".join(out)


def span(cls: str, text: str) -> str:
    return f'<span class="{cls}">{html.escape(text)}</span>'


def highlight_shell(code: str) -> str:
    out = []
    for line in code.splitlines(keepends=True):
        body = line.rstrip("\n")
        if body.startswith("$ "):
            out.append(span("prompt", "$ ") + html.escape(body[2:]))
        elif body.startswith("> "):
            out.append(span("prompt", "> ") + html.escape(body[2:]))
        elif body.startswith("# ") or body.startswith("---"):
            out.append(span("c", body))
        else:
            out.append(span("out", body))
        out.append("\n")
    return "".join(out).rstrip("\n")


def highlight_moonbit(code: str) -> str:
    i, n, out = 0, len(code), []
    while i < n:
        ch = code[i]
        # line comments, including the `///|` separator the formatter writes
        if code.startswith("//", i):
            j = code.find("\n", i)
            j = n if j < 0 else j
            out.append(span("c", code[i:j]))
            i = j
            continue
        # strings, byte strings and chars
        if ch in "\"'" or (ch == "b" and i + 1 < n and code[i + 1] == '"'):
            start = i
            if ch == "b":
                i += 1
            quote = code[i]
            i += 1
            while i < n:
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == quote:
                    i += 1
                    break
                i += 1
            out.append(span("s", code[start:i]))
            continue
        # attributes: #derive(...), #app.get(...)
        if ch == "#" and i + 1 < n and (code[i + 1].isalpha() or code[i + 1] == "["):
            j = i + 1
            while j < n and (code[j].isalnum() or code[j] in "._"):
                j += 1
            out.append(span("o", code[i:j]))
            i = j
            continue
        # package references: @moonapi.App
        if ch == "@" and i + 1 < n and code[i + 1].isalpha():
            j = i + 1
            while j < n and (code[j].isalnum() or code[j] == "_"):
                j += 1
            out.append(span("p", code[i:j]))
            i = j
            continue
        if ch.isdigit():
            j = i
            while j < n and (code[j].isalnum() or code[j] in "._"):
                j += 1
            out.append(span("num", code[i:j]))
            i = j
            continue
        if ch.isalpha() or ch == "_":
            j = i
            while j < n and (code[j].isalnum() or code[j] == "_"):
                j += 1
            word = code[i:j]
            if word in KEYWORDS:
                out.append(span("k", word))
            elif j < n and code[j] == "(":
                out.append(span("fn", word))
            elif word[0].isupper():
                out.append(span("t", word))
            else:
                out.append(html.escape(word))
            i = j
            continue
        if code[i:i+2] in ("->", "=>", "|>", "::"):
            out.append(span("op", code[i:i+2]))
            i += 2
            continue
        out.append(html.escape(ch))
        i += 1
    return "".join(out)


# --------------------------------------------------------------------------
# blocks
# --------------------------------------------------------------------------

def style_controls(group, *, variants=None, compact=False):
    """One registry drives the preference panel, live stage and source example."""
    meta = PARADIGMS[group] if group else None
    options = meta["choices"] if meta else {}
    controls = []
    hints = []
    for i, key in enumerate(variants or options):
        option = options.get(key)
        name = option["name"] if option else STYLE_LABELS[key]
        state = "true" if i == 0 else "false"
        control = (f'role="tab" aria-selected="{state}"' if variants
                   else f'aria-pressed="{state}" data-style-pick')
        lines = " ".join(map(str, option.get("lines", []))) if option else ""
        controls.append(
            f'<button type="button" data-style="{key}" {control} data-lines="{lines}">'
            f'{bi(name)}</button>'
        )
        if not variants and not compact:
            hidden = "" if i == 0 else " hidden"
            hints.append(f'<div data-hint="{key}"{hidden}>{bi(option["hint"])}</div>')
    role = "tablist" if variants else "group"
    label = "API style" if not group or group == "routes" else meta["title"]["en"]
    return (
        f'<div class="choices" role="{role}" aria-label="{html.escape(label)}">'
        f'{"".join(controls)}</div>{"".join(hints)}'
    )


def preference_panel(course, page):
    # Derive the selector and links from the same lessons as the inline controls.
    # A shared example has a single preference, but a different link in each track.
    links = {}
    options = []
    for track in course["tracks"]:
        num = track["num"]
        targets = {}
        for lesson in track["pages"]:
            slug = lesson["slug"]
            prefix = "" if page.get("slug") == slug else slug + ".html"
            if group := lesson.get("paradigm"):
                targets[group] = prefix + "#lab"
            for section in lesson["sections"]:
                for block in section["blocks"]:
                    if group := block.get("paradigm") or block.get("focus"):
                        target = prefix + "#" + section["id"]
                        if group == lesson.get("paradigm"):
                            continue
                        preferred = PARADIGMS[group]["lesson"] == slug + "#" + section["id"]
                        if group not in targets or (not targets[group].startswith("#") and (not prefix or preferred)):
                            targets[group] = target
        if not targets:
            continue
        for key, href in targets.items():
            links.setdefault(key, {})[num] = href
        current = any(p is page for p in track["pages"]) if page.get("slug") else track.get("book") is course["site"]
        selected = " selected" if current else ""
        name = {lang: html.escape(num + " · " + label) for lang, label in track["name"].items()}
        options.append(f'<option value="{num}" data-en="{name["en"]}" data-zh="{name["zh"]}"'
                       f'{selected}>{name["en"]}</option>')

    rows = []
    for key, meta in PARADIGMS.items():
        if key not in links:
            continue
        targets = "".join(
            f'<a data-pref-link="{num}" href="{href}">{html.escape(meta["library"])} ↗</a>'
            for num, href in links[key].items()
        )
        rows.append(
            f'<section data-scope="{key}"><div class="pref-title">'
            f'<strong>{bi(meta["title"])}</strong>{targets}</div>'
            f'{style_controls(key)}</section>'
        )
    return f"""<dialog id="preferences" aria-labelledby="pref-name">
  <header><h2 id="pref-name">{ui("codeStyles")}</h2>
    <select data-pref-track aria-label="Learning track">{"".join(options)}</select>
    <button class="icon-btn" type="button" data-close aria-label="Close">×</button>
  </header>
  <div class="pref-body">{"".join(rows)}</div>
  <form method="dialog"><button class="done-button">{ui("done")}</button></form>
</dialog>"""


def render_code(block: dict, *, lab_source=False) -> str:
    variants = block["variants"]
    group = block.get("paradigm")
    focus = block.get("focus")
    scope = group or focus
    attr = f' data-scope="{scope}"' if scope else (' data-scope="general"' if len(variants) > 1 else "")
    if lab_source:
        attr += ' id="lab-source" tabindex="-1"'
    if len(variants) > 1 and "default" in block:
        attr += f' data-default="{block["default"]}"'
    tabs = ""
    if len(variants) > 1:
        keys = [v["style"] for v in variants]
        controls = style_controls(group, variants=keys)
        tabs = (
            f'<div class="code-tools">{controls}'
            f'<button type="button" class="compare" data-compare aria-pressed="false">'
            '<svg viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true">'
            '<path d="M3 6h14l-4-4M17 14H3l4 4"/></svg>'
            f'{ui("compare")}</button></div>'
        )
    elif focus:
        tabs = (f'<div class="code-tools">{style_controls(focus, compact=True)}'
                f'<a href="#lab" class="lab-link">↑ <span>{ui("backLab")}</span>'
                f'<span>{ui("shortLab")}</span></a></div>')

    panes = []
    default = block.get("default", variants[0]["style"])
    for v in variants:
        key = v["style"]
        hidden = "" if key == default else " hidden"
        lang = v.get("lang", "moonbit")
        file = html.escape(v.get("file", ""))
        lines = (line.rstrip() for line in v["code"].strip("\n").splitlines())
        source = highlight("\n".join(lines), lang)
        if focus:
            source = "\n".join(f'<span data-line="{i}">{line}</span>'
                               for i, line in enumerate(source.split("\n"), 1))
        hint = ""
        label = ""
        if group:
            choice = PARADIGMS[group]["choices"][key]
            hint = f'<div class="variant-hint">{bi(v.get("hint", choice["hint"]))}</div>'
            label = f'<b class="compare-name">{bi(choice["name"])}</b>'
        panes.append(
            f'<div class="pane" data-style="{key}"{hidden}>{label}{hint}'
            f'<div class="pane__bar"><span class="pane__file">{file}</span>'
            f'<button class="copy" type="button" data-wrap aria-pressed="false">{ui("wrap")}</button>'
            f'<button class="copy" type="button" data-copy>{ui("copy")}</button></div>'
            f'<pre tabindex="0"><code data-lang="{lang}">{source}</code></pre></div>'
        )

    caption = (
        f'<div class="code__note">{bi(block["note"])}</div>' if block.get("note") else ""
    )
    return f'<div class="code" data-code{attr}>{tabs}{"".join(panes)}{caption}</div>'


def render_term(block: dict) -> str:
    rows = []
    for step in block.get("steps", []):
        cmd = html.escape(step["cmd"])
        rows.append(f'<span class="prompt">$ </span>{cmd}')
        for line in step.get("out", []):
            rows.append(f'<span class="out">{html.escape(line)}</span>')
    body = "\n".join(rows)
    return (
        '<div class="code term" data-code>'
        '<div class="pane__bar"><span class="pane__file">shell</span>'
        f'<button class="copy" type="button" data-copy>{ui("copy")}</button></div>'
        f'<pre tabindex="0"><code data-lang="shell">{body}</code></pre>'
        "</div>"
    )


def render_table(block: dict) -> str:
    head = "".join(f"<th>{bi(c)}</th>" for c in block["head"])
    rows = []
    for row in block["rows"]:
        cells = "".join(f"<td>{bi(c)}</td>" for c in row)
        rows.append(f"<tr>{cells}</tr>")
    return (
        '<div class="table-wrap scroll"><table><thead><tr>'
        f"{head}</tr></thead><tbody>{''.join(rows)}</tbody></table></div>"
    )


def render_block(block: dict, *, lab_source=False) -> str:
    kind = block["type"]
    if kind == "p":
        return f"<p>{bi(block['text'])}</p>"
    if kind == "h3":
        return f'<h3 id="{block["id"]}">{bi(block["text"])}</h3>'
    if kind == "code":
        return render_code(block, lab_source=lab_source)
    if kind == "term":
        return render_term(block)
    if kind == "table":
        return render_table(block)
    if kind == "note":
        return (
            f'<div class="note"><b>{bi(block["title"])}</b>'
            f'<div>{bi(block["text"])}</div></div>'
        )
    if kind == "try":
        items = "".join(f"<li>{bi(i)}</li>" for i in block["items"])
        return (
            f'<div class="try"><h3>{bi(block["title"])}</h3><ol>{items}</ol></div>'
        )
    if kind == "know":
        items = "".join(
            f'<li><span class="know__tick" aria-hidden="true"><svg width="12" height="12" '
            'viewBox="0 0 12 12"><path d="M2 6.4 4.6 9 10 3.4" fill="none" stroke="currentColor" '
            'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
            f"<span>{bi(i)}</span></li>"
            for i in block["items"]
        )
        return (
            f'<div class="know"><h3>{bi(block["title"])}</h3>'
            f'<ul>{items}</ul></div>'
        )
    if kind == "list":
        items = "".join(f"<li>{bi(i)}</li>" for i in block["items"])
        return f"<ul>{items}</ul>"
    raise SystemExit(f"unknown block type: {kind}")


def render_pattern_badges(ids: list, patterns: dict) -> str:
    if not ids:
        return ""
    chips = []
    for pid in ids:
        p = patterns.get(pid)
        if not p:
            continue
        chips.append(
            f'<span class="pbadge" data-pattern="{html.escape(pid)}" tabindex="0">'
            f'<span class="pbadge__id">{html.escape(pid)}</span>'
            f'<span class="pcard" role="tooltip">'
            f'<span class="pcard__head">{html.escape(pid)} · {bi(p["name"])}</span>'
            f'<span class="pcard__lin">{html.escape(p["lineage"])}</span>'
            f'<span class="pcard__body">{bi(p["summary"])}</span>'
            f'<span class="pcard__warn">{bi(p["warn"])}</span>'
            f"</span></span>"
        )
    return f'<div class="pbadges">{"".join(chips)}</div>' if chips else ""


def render_sections(page: dict, patterns: dict | None = None, *, lab_source=None) -> str:
    pmap = patterns or {}
    out = []
    for i, sec in enumerate(page["sections"], start=1):
        badges = render_pattern_badges(sec.get("patterns", []), pmap)
        body = "".join(render_block(b, lab_source=b is lab_source) for b in sec["blocks"])
        out.append(
            f'<section id="{sec["id"]}">'
            f'<h2><span class="n">{i:02d}</span>{bi(sec["title"])}</h2>'
            f"{badges}{body}</section>"
        )
    return "\n".join(out)


# --------------------------------------------------------------------------
# shell
# --------------------------------------------------------------------------

UI = {
    "onthispage": {"en": "On this page", "zh": "本页目录"},
    "wrap": {"en": "Wrap", "zh": "折行"},
    "copy": {"en": "Copy", "zh": "复制"},
    "prev": {"en": "Previous", "zh": "上一章"},
    "next": {"en": "Next", "zh": "下一章"},
    "courselink": {"en": "The course", "zh": "课程首页"},
    "soon": {"en": "not written yet", "zh": "待写"},
    "progress": {"en": "Your progress", "zh": "阅读进度"},
    "edit": {"en": "Edit this page", "zh": "编辑此页"},
    "know": {"en": "You can now", "zh": "现在你能"},
    "tracks": {"en": "Learning tracks", "zh": "学习轨道"},
    "contents": {"en": "Chapters", "zh": "章节"},
    "setup": {"en": "Setup", "zh": "环境准备"},
    "handbook": {"en": "Interactive handbook", "zh": "交互式技术手册"},
    "hello": {"en": "Hello,", "zh": "你好，"},
    "browse": {"en": "Explore tracks", "zh": "浏览各轨"},
    "start": {"en": "Start with chapter 01", "zh": "从第 1 章开始"},
    "diagram": {"en": "The stack", "zh": "技术栈分层"},
    "firstStep": {"en": "Try this first", "zh": "先试一试"},
    "source": {"en": "Source", "zh": "源码"},
    "lab": {"en": "Live lab", "zh": "交互实验"},
    "shortLab": {"en": "Lab", "zh": "实验"},
    "backLab": {"en": "Back to the lab", "zh": "回到实验"},
    "codeStyles": {"en": "Code & views", "zh": "写法与视图"},
    "done": {"en": "Done", "zh": "完成"},
    "compare": {"en": "Compare", "zh": "对照"},
    "skip": {"en": "Skip to content", "zh": "跳到正文"},
    "loading": {"en": "Loading…", "zh": "加载中…"},
    "reset": {"en": "Reset", "zh": "重置"},
    "themeSystem": {"en": "System", "zh": "跟随系统"},
    "themeLight": {"en": "Light", "zh": "浅色"},
    "themeDark": {"en": "Dark", "zh": "深色"},
    "themeScheduled": {"en": "Scheduled", "zh": "定时切换"},
    "themeTz": {"en": "Timezone", "zh": "时区"},
}


def ui(key: str) -> str:
    pair = UI[key]
    return "".join(
        f'<span lang="{lang}" data-lang="{lang}">{html.escape(pair[lang])}</span>' for lang in LANGS
    )

def stamp(name: str) -> str:
    """The first characters of an asset's hash, so a page names the version it was
    built with and a browser holding the last one fetches the new one."""
    return hashlib.sha256((DOCS / "assets" / name).read_bytes()).hexdigest()[:10]


GITHUB = (
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">'
    '<path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.34c-2.23.48-2.7-1.07-2.7-1.07'
    "-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.88 "
    "2.34.67.07-.52.28-.88.51-1.08-1.78-.2-3.65-.89-3.65-3.96 0-.87.31-1.59.82-2.15-.08-.2"
    "-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1"
    ".16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.08-1.87 3.76-3.66 3.96.29.25.54.73.54 1.48v2.2c0 "
    '.21.15.46.55.38A8 8 0 0 0 8 0Z"/></svg>'
)

SUN = (
    '<svg class="sun" width="16" height="16" viewBox="0 0 24 24" fill="none" '
    'stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/>'
    '<path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5'
    'M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5" stroke-linecap="round"/></svg>'
)

MOON = (
    '<svg class="moon" width="16" height="16" viewBox="0 0 24 24" fill="none" '
    'stroke="currentColor" stroke-width="1.7" aria-hidden="true">'
    '<path d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4Z" stroke-linejoin="round"/></svg>'
)


def plain(node: dict) -> str:
    """The words of a string that may carry markup.

    A cover title is written for the page — `<br>` for the line break, `<em>` for
    the one word that should lean — and neither belongs in `<title>`, where it
    would be read out as angle brackets.
    """
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", node["en"])).strip()


def head(course: dict, page: dict, skin: str = "cover") -> str:
    site = course["site"]
    sheet = "skins/" + skin + ".css"
    title = plain(page["title"])
    if skin != "cover":
        title += " — " + site["short"]
    summary = page.get("lead") or page.get("standfirst") or {"en": ""}
    return f"""<!DOCTYPE html>
<html lang="en" data-lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(plain(summary))}">
<link rel="icon" href="assets/favicon.svg?v={stamp("favicon.svg")}" type="image/svg+xml">
<script src="assets/preferences.js?v={stamp("preferences.js")}"></script>
<link rel="stylesheet" href="assets/site.css?v={stamp("site.css")}">
<link rel="stylesheet" href="assets/{sheet}?v={stamp(sheet)}">
</head>
<body data-skin="{skin}" data-slug="{page.get("slug", "")}">
<a class="skip" href="#content">{ui("skip")}</a>
<header class="topbar">
  <button class="icon-btn menu" type="button" data-menu aria-label="Contents" aria-expanded="false">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round"/></svg>
  </button>
  <a class="brand" href="index.html" aria-label="moonhelo">
    <svg width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--accent)"/><path d="M9 21L16 11l7 10" fill="none" stroke="var(--accent-ink)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="11" r="2.6" fill="var(--accent-ink)"/></svg>
    <span>moonhelo</span>
  </a>
  <nav class="toplinks">
    <a href="index.html#tracks">{ui("tracks")}</a>
    <a href="index.html#contents">{ui("contents")}</a>
    <a href="index.html#setup">{ui("setup")}</a>
  </nav>
  <div class="topbar__end">
    <button class="styles-btn" type="button" data-styles aria-haspopup="dialog" aria-controls="preferences">
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/></svg>
      <span>{ui("codeStyles")}</span>
    </button>
    <div class="lang" data-lang-menu>
      <button class="lang__btn" type="button" data-lang-toggle aria-haspopup="listbox" aria-expanded="false" aria-label="Language">
        <span data-lang-current>en</span>
        <svg class="lang__chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <ul class="lang__list" role="listbox" aria-label="Language" hidden>
        <li class="lang__opt" role="option" data-lang-option="en" aria-selected="true" tabindex="-1">en</li>
        <li class="lang__opt" role="option" data-lang-option="zh" aria-selected="false" tabindex="-1">zh</li>
      </ul>
    </div>
    <div class="theme-menu" data-theme-menu>
      <button class="icon-btn" type="button" data-theme-toggle aria-haspopup="true" aria-expanded="false" aria-label="Switch theme">{SUN}{MOON}</button>
      <div class="theme-pop" role="menu" aria-label="Theme" hidden>
        <button class="theme-opt" type="button" role="menuitemradio" data-theme-option="system" aria-checked="true">{ui("themeSystem")}</button>
        <button class="theme-opt" type="button" role="menuitemradio" data-theme-option="light" aria-checked="false">{ui("themeLight")}</button>
        <button class="theme-opt" type="button" role="menuitemradio" data-theme-option="dark" aria-checked="false">{ui("themeDark")}</button>
        <button class="theme-opt" type="button" role="menuitemradio" data-theme-option="scheduled" aria-checked="false">{ui("themeScheduled")}</button>
        <label class="theme-tz">
          <span>{ui("themeTz")}</span>
          <input type="text" data-theme-tz placeholder="UTC" autocomplete="off" spellcheck="false">
        </label>
      </div>
    </div>
    <a class="icon-btn" href="{site["repo"]}" aria-label="Source on GitHub">{GITHUB}</a>
  </div>
</header>
{preference_panel(course, page)}
"""


def sidebar(site: dict, page: dict, prefix: str) -> str:
    groups = []
    ready = len([c for c in site["chapters"] if c.get("ready")])
    for part in site["parts"]:
        items = []
        for ch in site["chapters"]:
            if ch.get("part") != part["id"]:
                continue
            current = ' class="on" aria-current="page"' if ch["slug"] == page.get("slug") else ""
            if ch.get("ready"):
                items.append(
                    f'<li data-slug="{ch["slug"]}"><a{current} href="{prefix}{ch["slug"]}.html">'
                    f'<span class="n">{ch["num"]}</span>{bi(ch["title"])}'
                    '<span class="tick" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 12 12">'
                    '<path d="M2 6.4 4.6 9 10 3.4" fill="none" stroke="currentColor" '
                    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
                    "</a></li>"
                )
            else:
                items.append(
                    f'<li><span class="soon"><span class="n">{ch["num"]}</span>'
                    f'{bi(ch["title"])}</span></li>'
                )
        groups.append(
            f'<div class="side__group"><div class="side__label">{bi(part["title"])}</div>'
            f'<ul>{"".join(items)}</ul></div>'
        )
    head = (
        '<div class="side__head">'
        f'<span>{ui("progress")}</span><span class="side__count" data-read-count data-total="{ready}">0 / {ready}</span>'
        '<span class="side__bar" aria-hidden="true"><span data-read-bar></span></span>'
        "</div>"
    )
    return (
        f'<aside class="sidebar" data-sidebar><nav aria-label="Chapters">{head}'
        f'{"".join(groups)}</nav></aside>'
    )


def toc(page: dict, *, interactive=False) -> str:
    lab = f'<a href="#lab" class="toc-lab">{ui("lab")}</a>' if interactive else ""
    items = "".join(
        f'<li><a href="#{s["id"]}">{bi(s["title"])}</a></li>' for s in page["sections"]
    )
    return (
        '<aside class="toc" aria-label="On this page">'
        f'<div class="toc__label">{ui("onthispage")}</div>'
        f"{lab}<ol>{items}</ol></aside>"
    )


def pager(site: dict, page: dict, prefix: str) -> str:
    chapters = [c for c in site["chapters"] if c.get("ready")]
    slugs = [c["slug"] for c in chapters]
    if page.get("slug") not in slugs:
        return ""
    i = slugs.index(page["slug"])
    left = ""
    if i > 0:
        prev = chapters[i - 1]
        left = (
            f'<a class="pager__link" href="{prefix}{prev["slug"]}.html"><span class="pager__dir">{ui("prev")}</span>'
            f'<span class="pager__title">{bi(prev["title"])}</span></a>'
        )
    else:
        left = (
            f'<a class="pager__link" href="{prefix}index.html"><span class="pager__dir">{ui("prev")}</span>'
            f'<span class="pager__title">{ui("courselink")}</span></a>'
        )
    # the next page is the next chapter in the course, written or not: when the
    # course stops at the last written chapter, the reader is told what comes next
    # instead of finding the pager empty on one side
    order = [c["slug"] for c in site["chapters"]]
    at = order.index(page["slug"])
    nxt = site["chapters"][at + 1] if at + 1 < len(site["chapters"]) else None
    right = ""
    if nxt and nxt.get("ready"):
        right = (
            f'<a class="pager__link next" href="{prefix}{nxt["slug"]}.html"><span class="pager__dir">{ui("next")}</span>'
            f'<span class="pager__title">{bi(nxt["title"])}</span></a>'
        )
    elif nxt:
        right = (
            f'<span class="pager__link next is-soon"><span class="pager__dir">{ui("next")}'
            f" · {ui('soon')}</span>"
            f'<span class="pager__title">{bi(nxt["title"])}</span></span>'
        )
    return f'<nav class="pager" aria-label="Chapters">{left}{right}</nav>'


def footer(site: dict, page: dict, prefix: str = "") -> str:
    edit = ""
    if page.get("slug"):
        edit = (
            f'<a class="foot__edit" href="{site["repo"]}/edit/master/docs/content/'
            f'{page["source"]}">{ui("edit")}</a>'
        )
    return (
        '<footer class="foot"><span>Apache-2.0</span>'
        f'<a href="{site["repo"]}">github.com/moonbitstack/moonhelo</a>'
        f"{edit}"
        f'<span class="foot__end">{bi(page.get("foot", {"en": "", "zh": ""}))}</span></footer>'
    )


# --------------------------------------------------------------------------
# pages
# --------------------------------------------------------------------------

def crumb(page: dict) -> str:
    """A chapter says which chapter it is."""
    return (
        f'<p class="crumb"><span lang="en" data-lang="en">Chapter {page["num"]}</span>'
        f'<span lang="zh" data-lang="zh">第 {page["num"]} 章</span></p>'
    )


def mark(track):
    accent = html.escape(track.get("accent", ""))
    return (
        '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" '
        'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'
        f'<path d="{html.escape(track["mark"])}"/><path class="mark-accent" d="{accent}"/></svg>'
    )


def render_lesson(course, track, page):
    site = course["site"]
    guide = track["guide"]
    if "book" in track:
        nav = sidebar(track["book"], page, "")
        trail = pager(track["book"], page, "")
        number = crumb(page)
    else:
        links = []
        for t in course["tracks"]:
            cur = ' class="on" aria-current="page"' if t == track else ""
            links.append(
                f'<li><a{cur} href="{t["href"]}"><span class="n">{t["num"]}</span>'
                f'{bi(t["name"])}</a></li>'
            )
        nav = (
            '<aside class="sidebar" data-sidebar><nav aria-label="Tracks">'
            f'<div class="side__label">{ui("tracks")}</div>'
            f'<ul>{"".join(links)}</ul></nav></aside>'
        )
        trail = f'<a class="return" href="index.html#tracks">← {ui("tracks")}</a>'
        number = f'<p class="crumb">{track["num"]} &nbsp; / &nbsp; {bi(guide["name"])}</p>'
    first_step = ""
    if step := page.get("step"):
        section = next(s for s in page["sections"] if s["id"] == step["section"])
        first_step = (
            f'<aside class="first-step"><b>{ui("firstStep")}</b>'
            f'<div>{bi(step)} <a href="#{section["id"]}">{bi(section["title"])} →</a></div></aside>'
        )
    widget = ""
    lab_source = None
    if guide.get("interactive") or "export" in guide:
        trail = f'<a class="return" href="#lab">↑ {ui("backLab")}</a> · ' + trail
        module = "guides/" + track["mode"] + ".js"
        switch = source_link = ""
        if mode := page.get("paradigm"):
            lab_source = next((block for section in page["sections"] for block in section["blocks"]
                               if block.get("focus") == mode), None)
            if lab_source:
                source_link = f'<a class="source-link" href="#lab-source">{ui("source")} <span aria-hidden="true">↓</span></a>'
            switch = f'<div class="view-switch" data-scope="{mode}">{style_controls(mode)}</div>'
        widget = f"""<section class="lab" id="lab" data-sandbox="{track["id"]}"
  data-plugin="{module}?v={stamp(module)}" data-export="{guide.get("export", "")}">
  <header>{mark(track)}<strong>{bi(guide["name"])}</strong>{source_link}
    <button type="button" data-reset>{ui("reset")}
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3.5 3v5h5M3.7 8a6.6 6.6 0 1 1 .3 5"/></svg>
    </button></header>
{switch}
  <div data-stage></div>
  <pre data-sb-out aria-live="polite">{ui("loading")}</pre>
</section>"""
    return f"""{head(course, page, track["skin"])}
<div class="shell">
{nav}
  <main id="content" class="main">
    <article class="doc">
      {number}
      <h1>{bi(page["title"], "span", "h1__t")}</h1>
      <p class="lead">{bi(page["lead"])}</p>
{first_step}
{widget}
{render_sections(page, course["patterns"], lab_source=lab_source)}
{trail}
    </article>
{footer(site, page)}
  </main>
{toc(page, interactive=bool(widget))}
</div>
{scripts(bool(widget))}
</body>
</html>
"""


def scripts(interactive=False):
    loader = ""
    if interactive:
        loader = f'<script type="module" src="assets/lab.js?v={stamp("lab.js")}"></script>'
    return f'<script src="assets/site.js?v={stamp("site.js")}"></script>{loader}'


def render_atlas(course, start):
    cover = course["cover"]
    tracks = course["tracks"]
    links = []
    for t in tracks:
        links.append(f"""<a class="track-card" data-track="{t["id"]}" href="{t["href"]}"
          aria-label="{t["num"]} · {html.escape(t["title"]["en"])}" data-label-zh="{html.escape(t["title"]["zh"])}">
          <span class="index-line">{t["num"]}<span aria-hidden="true">↗</span></span>
          {mark(t)}
          <strong>{bi(t["name"])}</strong>
          <small>{bi(t["guide"]["name"])}</small>
        </a>""")
    return f"""
  <section class="opening">
    <div class="intro">
      <p class="eyebrow"><i></i>{ui("handbook")}</p>
      <h1><em>{ui("hello")}</em><br>MoonBit Stack<span class="stop">.</span></h1>
      <p class="deck">{bi(cover["lead"])}</p>
      <div class="start">
        <a href="{start}.html">{ui("start")} <span aria-hidden="true">→</span></a>
        <a href="#tracks">{ui("browse")} <span aria-hidden="true">↓</span></a>
      </div>
    </div>
    <figure>{drawing(tracks)}
      <figcaption><span>FIG. 01</span> <span data-caption>{ui("diagram")}</span></figcaption>
    </figure>
  </section>
  <section id="tracks">
    <div class="index-head"><h2>{ui("tracks")}</h2><span>{len(tracks):02d}</span></div>
    <div class="tracks">{"".join(links)}</div>
  </section>
"""


def render_cover(course: dict) -> str:
    site = course["site"]
    page = read("cover.json")

    def figure(value: str) -> str:
        if value == "@chapters":
            return str(len(site["chapters"]))
        if value == "@ready":
            return str(len([c for c in site["chapters"] if c.get("ready")]))
        if value == "@libraries":
            return str(site["libraries"])
        return value

    facts = "".join(
        f'<li><span>{bi(f["label"])}</span><b>{figure(f["value"])}</b></li>'
        for f in page["facts"]
    )

    def exchange_part(label: dict, note: str, lines: list, kind: str) -> str:
        rows = []
        for i, line in enumerate(lines):
            if line == "":
                rows.append("")
            elif i == 0 and kind == "req":
                verb, _, rest = line.partition(" ")
                rows.append(f"<b>{html.escape(verb)}</b> {html.escape(rest)}")
            elif i == 0 and kind == "res":
                rows.append(f"<b>{html.escape(line)}</b>")
            elif ": " in line and not line.startswith("{"):
                name, _, value = line.partition(":")
                rows.append(
                    f'<span class="hdr">{html.escape(name)}:</span>{html.escape(value)}'
                )
            else:
                rows.append(f'<span class="body">{html.escape(line)}</span>')
        return (
            '<div class="exchange__part">'
            f'<div class="exchange__label">{bi(label)}<em>{html.escape(note)}</em></div>'
            f"<pre>{chr(10).join(rows)}</pre>"
            "</div>"
        )

    ex = page["exchange"]
    exchange = (
        '<div class="exchange">'
        + exchange_part(ex["reqLabel"], ex["reqNote"], ex["request"], "req")
        + exchange_part(ex["resLabel"], ex["resNote"], ex["response"], "res")
        + f'<p class="exchange__note">{bi(ex["note"])}</p>'
        + "</div>"
    )

    layers = "".join(
        f'<li class="layer"><span class="layer__n">{l["n"]}</span>'
        f'<span class="layer__lib">{l["lib"]}</span>'
        f'<span class="layer__did">{bi(l["did"])}'
        f'<span class="layer__lead" aria-hidden="true"></span>'
        f'<code class="layer__art">{html.escape(l["artifact"])}</code></span></li>'
        for l in page["layers"]
    )

    entries = []
    for ch in site["chapters"]:
        tag = "a" if ch.get("ready") else "span"
        href = f' href="{ch["slug"]}.html"' if ch.get("ready") else ""
        cls = "entry" + ("" if ch.get("ready") else " soon")
        tags = " · ".join(ch.get("tags", []))
        entries.append(
            f'<li class="{cls}"><{tag}{href}>'
            f'<span class="entry__n">{ch["num"]}</span>'
            f'<span class="entry__t">{bi(ch["title"])}</span>'
            f'<span class="entry__d">{bi(ch["blurb"])}</span>'
            f'<span class="entry__tags">{html.escape(tags)}</span>'
            f"</{tag}></li>"
        )

    first = next(c["slug"] for c in site["chapters"] if c.get("ready"))

    setup = page["setup"]
    styles = page["styles"]

    def style_name(row: dict) -> str:
        if row["style"]:
            return "".join(
                f'<span lang="{lang}" data-lang="{lang}">{STYLE_LABELS[row["style"]][lang]}</span>'
                for lang in LANGS
            )
        return bi(row["label"])

    style_rows = "".join(
        f'<li class="layer"><span class="layer__n">{r["n"]}</span>'
        f'<span class="layer__lib">{style_name(r)}</span>'
        f'<span class="layer__did">{bi(r["did"])}'
        f'<span class="layer__lead" aria-hidden="true"></span>'
        f'<code class="layer__art">{html.escape(r["artifact"])}</code></span></li>'
        for r in styles["rows"]
    )
    picks = "".join(
        f'<button type="button" data-style="{r["style"]}" data-style-pick aria-pressed="false">'
        f"{style_name(r)}</button>"
        for r in styles["rows"]
        if r["style"]
    )

    body = f"""{head(course, course["cover"])}
<main id="content" class="cover">
{render_atlas(course, first)}
  <section id="backend" class="sheet sheet--first">
    <div class="sheet__gutter"><span class="sheet__num">00</span>{bi(page["gutter"][0])}</div>
    <div class="sheet__body">
      <div class="masthead">
        <div>
          <p class="kicker">{bi(page["kicker"])}</p>
          <h2>{raw(page["title"], "span", "title-lines")}</h2>
          <p class="standfirst">{bi(page["standfirst"])}</p>
          <ul class="facts">{facts}</ul>
          <p class="go">
            <a class="lead-link" href="{first}.html">01 · {bi(site["chapters"][0]["title"])}</a>
            <a href="{site["repo"]}">{bi(page["go"]["secondary"])}</a>
          </p>
        </div>
        {exchange}
      </div>
    </div>
  </section>

  <section class="sheet" id="stack">
    <div class="sheet__gutter"><span class="sheet__num">01</span>{bi(page["gutter"][1])}</div>
    <div class="sheet__body">
      <div class="sheet__head">
        <h2 class="sheet__title">{bi(page["layersTitle"])}</h2>
        <span class="sheet__hint">{bi(page["layersHint"])}</span>
      </div>
      <p class="about">{bi(page["layersLead"])}</p>
      <ol class="layers">{layers}</ol>
    </div>
  </section>

  <section class="sheet" id="setup">
    <div class="sheet__gutter"><span class="sheet__num">02</span>{bi(page["gutter"][2])}</div>
    <div class="sheet__body">
      <div class="sheet__head">
        <h2 class="sheet__title">{bi(setup["title"])}</h2>
        <span class="sheet__hint">{bi(setup["hint"])}</span>
      </div>
      <p class="about">{bi(setup["lead"])}</p>
        <p class="setup-step">{bi(setup["install"])}</p>
      <div class="installs">{"".join(render_code(item) for item in setup["installers"])}</div>
      <p class="setup-step">{bi(setup["launch"])}</p>
      {render_code(setup["server"])}
      <p class="setup-step">{bi(setup["probe"])}</p>
      {render_code(setup["ping"])}
      <p class="about">{bi(setup["next"])}</p>
    </div>
  </section>

  <section class="sheet" id="styles">
    <div class="sheet__gutter"><span class="sheet__num">03</span>{bi(page["gutter"][3])}</div>
    <div class="sheet__body">
      <div class="sheet__head">
        <h2 class="sheet__title">{bi(styles["title"])}</h2>
        <span class="sheet__hint">{bi(styles["hint"])}</span>
      </div>
      <p class="about">{bi(styles["lead"])}</p>
      <ol class="layers">{style_rows}</ol>
      <div class="picker" data-scope="routes" role="group" aria-label="API style">
        <span class="picker__label">{bi(styles["pick"])}</span>{picks}
      </div>
    </div>
  </section>

  <section class="sheet" id="contents">
    <div class="sheet__gutter"><span class="sheet__num">04</span>{bi(page["gutter"][4])}</div>
    <div class="sheet__body">
      <div class="sheet__head">
        <h2 class="sheet__title">{bi(page["contentsTitle"])}</h2>
        <span class="sheet__hint">{bi(page["contentsHint"])}</span>
      </div>
      <ol class="contents">{''.join(entries)}</ol>
    </div>
  </section>

  <div class="colophon">
    <span>Apache-2.0</span>
    <a href="{site["repo"]}">github.com/moonbitstack/moonhelo</a>
    <span>{bi(page["colophon"])}</span>
  </div>
</main>
{scripts()}
</body>
</html>
"""
    return body


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="fail if a page would change")
    args = ap.parse_args()

    course = load_course()
    pages = {"index.html": render_cover(course)}
    for track in course["tracks"]:
        for page in track["pages"]:
            pages[page["slug"] + ".html"] = render_lesson(course, track, page)

    changed = []
    for name, text in pages.items():
        target = DOCS / name
        new = text.encode("utf-8")
        old = target.read_bytes() if target.exists() else b""
        if old != new:
            changed.append(name)
            if not args.check:
                target.write_bytes(new)
    if args.check and changed:
        print("out of date: " + ", ".join(changed))
        return 1
    print(f"wrote {len(pages)} pages" + (f"; {len(changed)} changed" if args.check else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
