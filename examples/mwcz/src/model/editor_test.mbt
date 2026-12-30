///|
test "workspace editing, undo/redo, tab switching, and idle revision invariance" {
  let ws = @model.Workspace::demo()
  let rev0 = ws.revision
  ws.idle_tick()
  assert_eq(ws.revision, rev0)
  assert_eq(ws.idle_ticks, 1)

  let orig = ws.active_buffer().editor.text
  ws.insert_text("// hello\n")
  assert_true(ws.revision > rev0)
  assert_true(ws.active_buffer().dirty)
  assert_true(ws.active_buffer().editor.text != orig)

  assert_true(ws.undo())
  assert_eq(ws.active_buffer().editor.text, orig)
  assert_true(ws.redo())
  assert_true(ws.active_buffer().editor.text != orig)

  ws.select_tab(2)
  assert_eq(ws.active_buffer().title, "render.mbt")
  let matches = ws.palette.filter("gpu")
  assert_true(matches.length() >= 1)
  assert_eq(matches[0].item.id, "render.gpu")

  assert_true(ws.exec_command("render.gpu"))
  assert_eq(ws.mode, @model.RenderMode::Gpu)
  assert_eq(ws.mode.label(), "G · GPU")

  let t0 = ws.theme_kind()
  ws.cycle_theme()
  let t1 = ws.theme_kind()
  assert_true(t0 != t1 || ws.theme != @style.ThemeMode::Dark)
}
