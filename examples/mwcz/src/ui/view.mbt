///|
/// Telemetry displayed in the `mwcz` header and status bar.
pub(all) struct FrameStats {
  rendered : Int32
  skipped_idle : Int32
  cpu_pixels : Int32
  gpu_triangles : Int32
}

///|
/// Zeroed telemetry snapshot for the initial frame.
pub fn FrameStats::empty() -> FrameStats {
  { rendered: 0, skipped_idle: 0, cpu_pixels: 0, gpu_triangles: 0, }
}

///|
/// Builds the immediate-mode `moonegui` UI tree for the `mwcz` editor and
/// lowers it to a backend-agnostic `@moonsurf/spec.Frame`.
pub fn build_frame(
  ws : @model.Workspace,
  vp : @spec.Viewport,
  stats : FrameStats,
) -> @spec.Frame {
  let theme_kind = ws.theme_kind()
  let base_style = match theme_kind {
    @style.ThemeKind::Light => @ctx.light
    _ => @ctx.dark
  }
  let app = @surf.EguiApp::new(
    ui => draw_workspace(ui, ws, stats),
    style=base_style,
    title="mwcz · " + ws.mode.label(),
  )
  let raw = @spec.RawInput::new(vp, now=0.0, dt=0.016)
  @surf.step_for_target(app, raw, @surf.TargetProfile::DesktopSoft)
}

///|
fn draw_workspace(
  ui : @ctx.Ui,
  ws : @model.Workspace,
  stats : FrameStats,
) -> Unit {
  let buf = ws.active_buffer()
  let pos = buf.cursor_pos()
  let spans = ws.highlight_spans()
  ui.panel(
    u => {
      // Top bar: brand, backend badge, theme, cursor, idle-skip counter.
      ignore(
        u.horizontal(h => {
          ignore(@widget.heading(h, "mwcz"))
          ignore(@widget.badge(h, ws.mode.label(), tone=@ctx.Tone::Accent))
          let theme_lbl = match ws.theme_kind() {
            @style.ThemeKind::Light => "Light"
            @style.ThemeKind::Dark => "Dark"
            @style.ThemeKind::HighContrast => "Contrast"
          }
          ignore(@widget.badge(h, theme_lbl, tone=@ctx.Tone::Surface))
          ignore(
            @widget.caption(
              h,
              "Ln \{pos.line + 1}, Col \{pos.col + 1} · spans=\{spans.length()} · idle=\{stats.skipped_idle}",
            ),
          )
        }),
      )
      ignore(@widget.separator(u))
      // Editor tab bar.
      let (_, _) = @widget.tabs(u, ws.tab_titles(), ws.active, gap=6.0)
      ignore(@widget.separator(u))
      // Main split: project tree on the left, code editor on the right.
      ignore(
        u.horizontal(row => {
          ignore(
            row.vertical(side => {
              ignore(@widget.caption(side, "EXPLORER"))
              for t in ws.tree.visible_rows() {
                let prefix = if t.has_children { "v " } else { "  " }
                ignore(@widget.label(side, prefix + t.label))
              }
            }),
          )
          ignore(
            row.vertical(ed => {
              ignore(@widget.caption(ed, buf.path))
              let lines = buf.editor.text.split("\n").to_array()
              let limit = if lines.length() > 14 { 14 } else { lines.length() }
              for i in 0..<limit {
                let num = i + 1
                ignore(@widget.label(ed, "\{num} | \{lines[i]}"))
              }
            }),
          )
        }),
      )
      // Optional command palette overlay preview.
      if ws.palette.open {
        ignore(@widget.separator(u))
        ignore(@widget.badge(u, "PALETTE", tone=@ctx.Tone::Accent))
        let items = ws.palette.filter(ws.palette_query)
        let cap = if items.length() > 5 { 5 } else { items.length() }
        for i in 0..<cap {
          ignore(@widget.label(u, "> " + items[i].item.label))
        }
      }
      ignore(@widget.separator(u))
      // Bottom C/G telemetry strip.
      ignore(
        u.horizontal(bar => {
          ignore(@widget.caption(bar, ws.status))
          ignore(
            @widget.caption(
              bar,
              "frames=\{stats.rendered} C:px=\{stats.cpu_pixels} G:tris=\{stats.gpu_triangles}",
            ),
          )
        }),
      )
    },
    margin=8.0,
  )
  |> ignore
}
