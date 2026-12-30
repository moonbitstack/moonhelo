///|
test "dual C+G engine renders real CPU pixels, GPU batches, and skips idle frames" {
  let ws = @model.Workspace::demo(mode=@model.RenderMode::Dual)
  let vp = @spec.Viewport::new(480.0, 270.0)
  let engine = @render.DualEngine::new()

  let f0 = @ui.build_frame(ws, vp, @ui.FrameStats::empty())
  let r0 = engine.present(f0, ws.mode, ws.revision)
  assert_false(r0.skipped_idle)
  assert_eq(engine.rendered_frames, 1)
  let c0 = r0.cpu.unwrap()
  let g0 = r0.gpu.unwrap()
  assert_true(c0.non_bg_pixels > 0)
  assert_true(g0.draw_count > 0)
  assert_true(g0.triangle_count > 0)
  assert_true(g0.tiled_items > 0)
  assert_true(g0.wgsl_path_bytes > 0)
  assert_true(g0.wgsl_glyph_bytes > 0)
  assert_eq(c0.cmd_count, g0.cmd_count)

  // Idle frame with unchanged revision performs zero redraw.
  ws.idle_tick()
  let r_idle = engine.present(f0, ws.mode, ws.revision)
  assert_true(r_idle.skipped_idle)
  assert_eq(engine.rendered_frames, 1)
  assert_eq(engine.skipped_idle_frames, 1)

  // Real edit advances revision and updates CPU checksum.
  ws.insert_text("// live edit\n")
  let f1 = @ui.build_frame(ws, vp, {
    rendered: engine.rendered_frames,
    skipped_idle: engine.skipped_idle_frames,
    cpu_pixels: c0.non_bg_pixels,
    gpu_triangles: g0.triangle_count,
  })
  let r1 = engine.present(f1, ws.mode, ws.revision)
  assert_false(r1.skipped_idle)
  let c1 = r1.cpu.unwrap()
  assert_true(c1.checksum != c0.checksum)
  assert_true(c0.to_image().width == 480)
  assert_true(c0.to_app_frame().width == 480)
}
