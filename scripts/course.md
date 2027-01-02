# Editing the course

Run from the repository root:

```sh
python scripts/build_engine.py
python scripts/gen_site.py
python scripts/gen_site.py --check
python scripts/check_site_code.py
python scripts/check_snippets.py
```

Commit generated `docs/*.html` alongside `docs/content/**`. `docs/engine/tracks.js` is built on demand locally and in CI.

## Manifest and lessons

[course.json](../docs/content/course.json) is the v1 manifest validated by [course.py](course.py). All reader-facing text uses `{"en": "...", "zh": "..."}`.

* **Single-page track**: point `source` at `tracks/<id>/index.json`, pick a registered `skin` and `mode`, and provide a `40x40` SVG `mark`. Output renders to `track-<id>.html`.
* **Multi-chapter book**: point `source` at `site.json` (`parts` + `chapters`). Add `{slug}.json` per ready chapter and register its first-step prompt in [steps.json](../docs/content/steps.json).
* **Code verification**: every code variant either quotes an existing repository file (`"check": "quote"`, the default) or compiles standalone (`"check": "compile"` with optional `"context"`). Use `"check": "skip"` only for shell transcripts and illustrative pseudocode.

## Paradigm and view switchers

Register switchable groups in [paradigms.json](../docs/content/paradigms.json) (`title`, `library`, `lesson`, `choices`). Put annotation-based choices first so annotations remain the default paradigm.

* **Code block tabs**: set `"paradigm": "<group>"` on a `code` block and match variant `"style"` keys to `choices`. Readers can switch tabs, compare all variants side-by-side, or set preferences globally in `Code & views`.
* **Shared examples**: place reusable multi-paradigm blocks in [examples.json](../docs/content/examples.json) and embed them with `{"type": "example", "key": "<id>"}`.
* **Lab view switchers**: set `"paradigm": "<group>"` on a track lesson and `"focus": "<group>"` on its engine source block; `lines` highlights matching 1-based source lines.

## Skins and interactive guides

* **Skins**: add `<id>` to `skins` in `course.json` and create `docs/assets/skins/<id>.css` using `light-dark()` tokens.
* **Guides**: register `<mode>` under `guides` in `course.json` (with `"export"` for a MoonBit JS export in `engine/src/` or `"interactive": true`) and implement `export function mount({stage, find, bi, range, value, run, execute, view, on, signal})` in `docs/assets/guides/<mode>.js`.
* **Tests**: cover new paradigms or labs in [e2e/app.spec.mjs](../e2e/app.spec.mjs) and run `npx playwright test` inside `e2e/`.
