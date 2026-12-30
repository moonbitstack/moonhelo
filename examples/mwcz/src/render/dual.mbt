///|
/// Combined telemetry for a frame processed by `DualEngine`.
pub struct DualReport {
  mode : @model.RenderMode
  revision : Int32
  skipped_idle : Bool
  cmd_count : Int32
  cpu : CpuResult?
  gpu : GpuResult?
}

///|
/// Formats a concise one-line C/G telemetry summary.
pub fn DualReport::summary(self : DualReport) -> String {
  if self.skipped_idle {
    return "[\{self.mode.label()}] rev=\{self.revision} IDLE (zero redraw)"
  }
  let c = match self.cpu {
    Some(r) => "C:px=\{r.non_bg_pixels} chk=\{r.checksum}"
    None => "C:off"
  }
  let g = match self.gpu {
    Some(r) =>
      "G:draws=\{r.draw_count} tris=\{r.triangle_count} verts=\{r.vertex_count} tiles=\{r.tiled_items} wgsl=\{r.wgsl_path_bytes + r.wgsl_glyph_bytes}B"
    None => "G:off"
  }
  "[\{self.mode.label()}] rev=\{self.revision} cmds=\{self.cmd_count} \{c} | \{g}"
}

///|
/// Coordinates both `CpuRenderer` (`C`) and `GpuRenderer` (`G`) over one
/// `@moonsurf/spec.Frame` with dirty-revision idle short-circuiting.
pub struct DualEngine {
  cpu : CpuRenderer
  gpu : GpuRenderer
  mut last_revision : Int32
  mut last_mode : @model.RenderMode?
  mut rendered_frames : Int32
  mut skipped_idle_frames : Int32
}

///|
/// Creates a new dual C+G rendering engine.
pub fn DualEngine::new() -> DualEngine {
  {
    cpu: CpuRenderer::new(),
    gpu: GpuRenderer::new(),
    last_revision: -1,
    last_mode: None,
    rendered_frames: 0,
    skipped_idle_frames: 0,
  }
}

///|
/// Presents a frame only when `revision` or `mode` changed since the last draw.
pub fn DualEngine::present(
  self : DualEngine,
  frame : @spec.Frame,
  mode : @model.RenderMode,
  revision : Int32,
) -> DualReport {
  if self.last_revision == revision && self.last_mode == Some(mode) {
    self.skipped_idle_frames = self.skipped_idle_frames + 1
    return {
      mode,
      revision,
      skipped_idle: true,
      cmd_count: frame.draw.length(),
      cpu: self.cpu.last,
      gpu: self.gpu.last,
    }
  }
  let cpu = match mode {
    @model.RenderMode::Cpu | @model.RenderMode::Dual =>
      Some(self.cpu.render(frame))
    @model.RenderMode::Gpu => None
  }
  let gpu = match mode {
    @model.RenderMode::Gpu | @model.RenderMode::Dual =>
      Some(self.gpu.render(frame))
    @model.RenderMode::Cpu => None
  }
  self.last_revision = revision
  self.last_mode = Some(mode)
  self.rendered_frames = self.rendered_frames + 1
  {
    mode,
    revision,
    skipped_idle: false,
    cmd_count: frame.draw.length(),
    cpu,
    gpu,
  }
}
