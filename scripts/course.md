# Editing the course

Run from the repository root:

```sh
python scripts/build_engine.py
python scripts/gen_site.py
python scripts/gen_site.py --check
python scripts/check_site_code.py
python scripts/check_snippets.py
```

Commit generated `docs/index.html` and `docs/<book>/*.html` alongside `docs/content/**`. `docs/engine/tracks.js` is built on demand locally and in CI.

## Manifest and independent books

[course.json](../docs/content/course.json) is the v1 manifest validated by [course.py](course.py). All reader-facing text uses `{"en": "...", "zh": "..."}`.

* **Seven independent books**: each entry in `tracks` defines a standalone book under `docs/content/books/<id>/` with `book.json` (`parts` + `chapters`) and one `<slug>.json` per ready chapter. Pages render to `docs/<id>/<slug>.html` with a book-only sidebar, per-book reading progress, and no cross-book sidebar links.
* **First-step prompts**: register each chapter key (`"<book>/<slug>"`) in [steps.json](../docs/content/steps.json).
* **Code verification**: every code variant either quotes an existing repository file (`"check": "quote"`, the default) or compiles standalone (`"check": "compile"` with optional `"context"`). Use `"check": "skip"` only for shell transcripts and illustrative pseudocode.

## Chapter-local paradigm and view switchers

Register switchable groups in [paradigms.json](../docs/content/paradigms.json) (`title`, `library`, `lesson`, `choices`). Put annotation-based choices first so annotations remain the default paradigm.

* **Inline code tabs**: set `"paradigm": "<group>"` on a `code` block and match variant `"style"` keys to `choices`. Switchers are chapter-local and styled natively by each book's skin (`docs/assets/skins/<skin>.css`).
* **Shared examples**: place reusable multi-paradigm blocks in [examples.json](../docs/content/examples.json) and embed them with `{"type": "example", "key": "<id>"}`.
* **Lab view switchers**: set `"mode": "<guide>"` and `"paradigm": "<group>"` on a chapter and `"focus": "<group>"` on its engine source block; `lines` highlights matching 1-based source lines on that chapter page.

## Skins and interactive guides

* **Skins**: add `<id>` to `skins` in `course.json` and create `docs/assets/skins/<id>.css` using `light-dark()` tokens and matching switcher styles.
* **Guides**: register `<mode>` under `guides` in `course.json` (with `"export"` for a MoonBit JS export in `engine/src/` or `"interactive": true`) and implement `export function mount({stage, find, bi, range, value, run, execute, view, on, signal})` in `docs/assets/guides/<mode>.js`.
* **Tests**: cover new books, paradigms, or labs in [e2e/app.spec.mjs](../e2e/app.spec.mjs) and run `npx playwright test` inside `e2e/`.
