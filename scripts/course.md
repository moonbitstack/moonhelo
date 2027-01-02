# Editing the course

Run these commands from the repository root. Serve the generated pages over HTTP so
the browser can load the compiled MoonBit module.

```sh
python scripts/build_engine.py
python scripts/gen_site.py
python scripts/gen_site.py --check
python scripts/check_site_code.py
python -m http.server 4322 --bind 127.0.0.1 --directory docs
```

Commit the generated HTML alongside its sources. The build creates the ignored
`docs/engine/tracks.js` locally and on Pages.

## Content

[course.json](../docs/content/course.json) is the ordered manifest.
[course.py](course.py) validates version 1 before generation. All reader-facing
text uses an object with `en` and `zh` strings.

* A track specifies a JSON source relative to `docs/content`, a short bilingual
  `name`, a registered `skin` and an SVG path `mark` in a 40 by 40 view box.
  Order in the manifest controls the plates, index and navigation.
* For a single lesson, copy [the UI lesson](../docs/content/tracks/ui/index.json).
  Give it unique `id` and `num` values and choose a registered guide in `mode`.
  It renders to `track-{id}.html`.
* For a book, the track entry supplies `id`, `num`, `title` and `mode`. Its
  source lists `parts` and `chapters`. The first book supplies the cover index.
  To extend it, add a chapter in [site.json](../docs/content/site.json) with
  a unique slug, number, part, bilingual title and blurb. Supply the matching
  `{slug}.json` lesson and set `ready` to true.
* Each lesson has a title, lead and ordered sections. Each section has an
  anchor ID, title, optional pattern IDs and blocks. Paragraphs, notes, tables,
  code, shell transcripts, lists, exercises and recaps use the existing
  `p`, `note`, `table`, `code`, `term`, `list`, `try` and `know` formats.
  A code variant names a real file or declares `check` as `compile` with the
  context needed to type-check it. Reserve `skip` for transcripts.
* Add a short bilingual task in [steps.json](../docs/content/steps.json) keyed
  by the output filename without its extension. Its `section` must name the
  explanation on that page.

## Switching examples and views

Define a group in [paradigms.json](../docs/content/paradigms.json) with a
bilingual title, a library label, a preferred `lesson` anchor (slug and fragment),
and keyed `choices` with bilingual names and hints. The first choice is the
initial selection. Each group has its own session preference.

* For alternative implementations, give a code block the group's `paradigm`.
  Use the choice keys as the variants' `style` values. Each variant can override
  its hint. The reader can compare all variants and copy any one independently.
* For a shared example, put its blocks in
  [examples.json](../docs/content/examples.json) and reference them with
  `{"type":"example","key":"renderer"}`. The picker finds each track's local
  lesson automatically. The same choice follows the reader across lessons.
* For alternate views of an experiment, set `paradigm` on the lesson. Its source
  block can set `focus` to that group. Each choice's `lines` array lists the
  one-based source lines to highlight.

## Skins and guides

Add a skin ID to `skins` and create `docs/assets/skins/{id}.css`. Only that sheet
loads after the shared CSS. Use the existing paper, ink, accent and rule variables
with `light-dark()`. Readers keep their chosen palette and language across pages.

Register a mode under `guides` with a bilingual `name`. Reading only needs this
name. For a lab, set `export` to a MoonBit engine export or set `interactive` to
true for a browser-only guide. Add `docs/assets/guides/{mode}.js` exporting
`mount({stage, find, bi, range, value, run, execute, view, on, signal})`.

* Build controls inside `stage`. Use `find(selector)` to query that stage,
  `bi(en, zh)` for static labels, `range(key, label, min, max, initial)` to
  produce a slider and `value(key)` to read its number.
* `run(...args)` invokes the selected export, writes the result to the live
  output and returns it. A browser-only guide passes its output text to `run`.
* Use `view()` for the current choice. Elements with a matching `data-view`
  are shown automatically. Return a redraw function from `mount` to update
  without resetting the experiment. For previews, `execute(...args)` calls the
  engine without overwriting the live result.
* Register listeners with `on(element, event, handler)`. Reset aborts the old
  signal and remounts the stage. Release timers and other resources on abort.
* Add an exercise to [the browser tests](../e2e/app.spec.mjs) that covers
  intermediate values and reset. Run `npm test` from `e2e/` after installing
  its dependencies.
