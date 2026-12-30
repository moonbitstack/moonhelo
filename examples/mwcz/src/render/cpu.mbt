///|
/// Result of rasterizing one `@moonsurf/spec.Frame` purely on the CPU via
/// `@moongfx/surf.SoftSurfBackend` (`@moongfx/soft.Surface`).
pub struct CpuResult {
  width : Int32
  height : Int32
  pixels : Array[Byte]
  image : @raster.Image
  non_bg_pixels : Int32
  checksum : UInt64
  cmd_count : Int32
}

///|
/// Snapshot the CPU output as a `@moonimage/raster.Image`.
pub fn CpuResult::to_image(self : CpuResult) -> @raster.Image {
  self.image
}

///|
/// Converts the CPU RGBA8 buffer into a `@moonapp.Frame` ready for native
/// window presentation (Win32 / AppKit / X11 / Wayland).
pub fn CpuResult::to_app_frame(self : CpuResult) -> @moonapp.Frame {
  @app_surf.blit_rgba_to_frame(self.pixels, self.width, self.height)
}

///|
/// Pure-CPU software renderer for `mwcz`. Zero GPU context required.
pub struct CpuRenderer {
  mut frames : Int32
  mut last : CpuResult?
}

///|
/// Creates a new pure-CPU renderer.
pub fn CpuRenderer::new() -> CpuRenderer {
  { frames: 0, last: None, }
}

///|
/// Renders a `@moonsurf/spec.Frame` onto an RGBA8 software surface.
pub fn CpuRenderer::render(
  self : CpuRenderer,
  frame : @spec.Frame,
) -> CpuResult {
  let backend = @surf.SoftSurfBackend::new(frame.viewport)
  @spec.Backend::present(backend, frame) catch {
    _ => ()
  }
  let pixels = backend.pixels()
  let image = backend.to_image()
  let w = backend.surface().width()
  let h = backend.surface().height()
  let (bx, by, bz) = frame.background.components()
  let bg_r = (bx * 255.0).to_int().to_byte()
  let bg_g = (by * 255.0).to_int().to_byte()
  let bg_b = (bz * 255.0).to_int().to_byte()
  let mut non_bg = 0
  let mut hash = 14695981039346656037UL
  let mut i = 0
  while i + 3 < pixels.length() {
    let r = pixels[i]
    let g = pixels[i + 1]
    let b = pixels[i + 2]
    if r != bg_r || g != bg_g || b != bg_b {
      non_bg = non_bg + 1
    }
    hash = (hash ^ r.to_uint64()) * 1099511628211UL
    hash = (hash ^ g.to_uint64()) * 1099511628211UL
    hash = (hash ^ b.to_uint64()) * 1099511628211UL
    i = i + 4
  }
  let res = {
    width: w,
    height: h,
    pixels,
    image,
    non_bg_pixels: non_bg,
    checksum: hash,
    cmd_count: frame.draw.length(),
  }
  self.frames = self.frames + 1
  self.last = Some(res)
  res
}
