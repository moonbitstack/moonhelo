///|
fn parse_mode_arg(args : Array[String]) -> @model.RenderMode {
  let mut i = 1
  while i < args.length() {
    if args[i] == "--mode" && i + 1 < args.length() {
      match @model.RenderMode::parse(args[i + 1]) {
        Some(m) => return m
        None => ()
      }
      i = i + 2
      continue
    }
    i = i + 1
  }
  @model.RenderMode::Dual
}

///|
fn main {
  let args = @env.args()
  let start_mode = parse_mode_arg(args)
  let ws = @model.Workspace::demo(mode=start_mode)
  let vp = @spec.Viewport::new(640.0, 360.0)
  let engine = @render.DualEngine::new()

  let present = fn(label : String) {
    let stats : @ui.FrameStats = {
      rendered: engine.rendered_frames,
      skipped_idle: engine.skipped_idle_frames,
      cpu_pixels: match engine.cpu.last {
        Some(c) => c.non_bg_pixels
        None => 0
      },
      gpu_triangles: match engine.gpu.last {
        Some(g) => g.triangle_count
        None => 0
      },
    }
    let frame = @ui.build_frame(ws, vp, stats)
    let report = engine.present(frame, ws.mode, ws.revision)
    println("  " + label + " -> " + report.summary())
  }

  println("mwcz · cpui/winc-style dual CPU (C) + GPU (G) editor showcase")
  present("boot")
  ws.insert_text("// pure MoonBit editor\n")
  present("type")
  ignore(ws.undo())
  present("undo")
  ignore(ws.redo())
  present("redo")
  ws.set_palette_open(true, query="render")
  present("palette")
  ws.set_palette_open(false)
  ws.select_tab(2)
  present("tab")
  ws.idle_tick()
  present("idle#1")
  ws.idle_tick()
  present("idle#2")
  ws.idle_tick()
  present("idle#3")
  ws.set_mode(@model.RenderMode::Cpu)
  present("mode:C")
  ws.set_mode(@model.RenderMode::Gpu)
  present("mode:G")
  ws.set_mode(@model.RenderMode::Dual)
  present("mode:C+G")
  println(
    "summary: rendered=\{engine.rendered_frames} skipped_idle=\{engine.skipped_idle_frames}",
  )
}
