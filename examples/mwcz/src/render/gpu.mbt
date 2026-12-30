///|
/// Result of lowering a `@moonsurf/spec.Frame` into a GPU draw batch and
/// WGSL tile bins via `@moongfx/gpu` and `@moongfx/wgpu`.
pub struct GpuResult {
  batch : @gpu.Batch
  vertex_count : Int32
  index_count : Int32
  triangle_count : Int32
  draw_count : Int32
  tiled_items : Int32
  wgsl_path_bytes : Int32
  wgsl_glyph_bytes : Int32
  cmd_count : Int32
}

///|
/// Batched GPU lowering renderer for `mwcz` sharing the same `DrawCmd` input
/// stream as `CpuRenderer`.
pub struct GpuRenderer {
  mut frames : Int32
  mut last : GpuResult?
}

///|
/// Creates a new GPU batch renderer.
pub fn GpuRenderer::new() -> GpuRenderer {
  { frames: 0, last: None, }
}

///|
fn rect_to_path(r : @moonmath.Rect, radius : Double) -> @moongfx.Path {
  let lo = r.min()
  let hi = r.max()
  let b = @moongfx.Path::builder()
  ignore(radius)
  ignore(b.move_to(@moonmath.Vec2::new(lo.x, lo.y)))
  ignore(b.line_to(@moonmath.Vec2::new(hi.x, lo.y)))
  ignore(b.line_to(@moonmath.Vec2::new(hi.x, hi.y)))
  ignore(b.line_to(@moonmath.Vec2::new(lo.x, hi.y)))
  ignore(b.close())
  b.build()
}

///|
fn fill_to_paint(f : @spec.Fill) -> @moongfx.Paint {
  match f {
    @spec.Fill::Solid(c) => @moongfx.solid(c)
    @spec.Fill::LinearGradient(stops~, ..) =>
      if stops.length() > 0 {
        @moongfx.solid(stops[0].color)
      } else {
        @moongfx.solid(@moonrgba.Color::black())
      }
    @spec.Fill::RadialGradient(stops~, ..) =>
      if stops.length() > 0 {
        @moongfx.solid(stops[0].color)
      } else {
        @moongfx.solid(@moonrgba.Color::black())
      }
  }
}

///|
fn lower_cmds(
  cmds : Array[@spec.DrawCmd],
  builder : @gpu.BatchBuilder,
  grid : @wgpu.TileGrid,
) -> Unit {
  for cmd in cmds {
    match cmd {
      @spec.DrawCmd::Rect(rect~, radius~, fill~, stroke~) => {
        let path = rect_to_path(rect, radius)
        let lo = rect.min()
        let hi = rect.max()
        grid.bin({ min_x: lo.x, min_y: lo.y, max_x: hi.x, max_y: hi.y, })
        if fill is Some(f) {
          let tris = @moongfx.fill(path)
          builder.fill(tris, fill_to_paint(f))
        }
        if stroke is Some(s) {
          let st = @moongfx.Stroke::new(Float::from_double(s.width))
          let tris = @moongfx.stroke(path, st)
          builder.fill(tris, @moongfx.solid(s.color))
        }
      }
      @spec.DrawCmd::TextRun(x~, y~, text~, size~, color~, ..) => {
        let w = Float::from_double(text.length().to_double() * size * 0.56)
        let h = Float::from_double(size)
        let x0 = Float::from_double(x)
        let y0 = Float::from_double(y)
        let b : @moongfx.Bounds = {
          min_x: x0,
          min_y: y0,
          max_x: x0 + w,
          max_y: y0 + h,
        }
        let quad = @moongfx.Quad::of_bounds(b)
        grid.bin(b)
        builder.mask_quad(b, quad, @moongfx.solid(color), 0)
      }
      @spec.DrawCmd::Retained(cmds=inner, ..) =>
        lower_cmds(inner, builder, grid)
      _ => ()
    }
  }
}

///|
/// Lowers a `@moonsurf/spec.Frame` into GPU vertex/index batches, tile bins,
/// and validates presence of the `@moongfx/wgpu` WGSL shaders.
pub fn GpuRenderer::render(
  self : GpuRenderer,
  frame : @spec.Frame,
) -> GpuResult {
  let builder = @gpu.BatchBuilder::new()
  let cols = (frame.viewport.width.to_int() + 15) / 16
  let rows = (frame.viewport.height.to_int() + 15) / 16
  let grid = @wgpu.TileGrid::new(
    if cols < 1 {
      1
    } else {
      cols
    },
    if rows < 1 {
      1
    } else {
      rows
    },
  )
  lower_cmds(frame.draw, builder, grid)
  let batch = builder.build()
  let (_, tiled_items) = grid.prefix_sum()
  let res = {
    batch,
    vertex_count: batch.vertices.length(),
    index_count: batch.indices.length(),
    triangle_count: batch.triangle_count(),
    draw_count: batch.draw_count(),
    tiled_items,
    wgsl_path_bytes: @wgpu.path_wgsl.length(),
    wgsl_glyph_bytes: @wgpu.glyph_wgsl.length(),
    cmd_count: frame.draw.length(),
  }
  self.frames = self.frames + 1
  self.last = Some(res)
  res
}
