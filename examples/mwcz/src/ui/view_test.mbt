///|
test "build_frame emits valid non-empty draw commands across modes and themes" {
  let ws = @model.Workspace::demo()
  let vp = @spec.Viewport::new(640.0, 360.0)
  let f1 = @ui.build_frame(ws, vp, @ui.FrameStats::empty())
  assert_true(f1.draw.length() > 0)
  ws.set_palette_open(true, query="gpu")
  ws.cycle_theme()
  let f2 = @ui.build_frame(ws, vp, @ui.FrameStats::empty())
  assert_true(f2.draw.length() > f1.draw.length())
}
