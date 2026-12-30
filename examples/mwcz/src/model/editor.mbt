///|
/// Rendering backend mode for `mwcz`.
#derive(Eq, @debug.Debug)
pub(all) enum RenderMode {
  Cpu
  Gpu
  Dual
}

///|
/// Short display label for the active rendering mode.
pub fn RenderMode::label(self : RenderMode) -> String {
  match self {
    Cpu => "C · CPU"
    Gpu => "G · GPU"
    Dual => "C+G · Dual"
  }
}

///|
/// Parses a CLI backend flag (`cpu`, `gpu`, or `dual`).
pub fn RenderMode::parse(text : StringView) -> RenderMode? {
  match text {
    "cpu" | "CPU" | "c" | "C" => Some(Cpu)
    "gpu" | "GPU" | "g" | "G" => Some(Gpu)
    "dual" | "DUAL" | "both" | "cg" | "C+G" => Some(Dual)
    _ => None
  }
}

///|
/// A single editable file buffer inside the `mwcz` workspace.
pub struct Buffer {
  path : String
  title : String
  editor : @widget.CodeEditor
  mut dirty : Bool
}

///|
/// Constructs a buffer initialized with source text.
pub fn Buffer::new(path : String, title : String, content : String) -> Buffer {
  {
    path,
    title,
    editor: @widget.CodeEditor::new(content, char_width=7.8, line_height=18.0),
    dirty: false,
  }
}

///|
/// Total number of lines in this buffer.
pub fn Buffer::line_count(self : Buffer) -> Int32 {
  self.editor.line_count()
}

///|
/// Cursor `(line, col)` for the primary caret.
pub fn Buffer::cursor_pos(self : Buffer) -> @widget.CursorPos {
  let offset = if self.editor.cursors.length() > 0 {
    self.editor.cursors[0]
  } else {
    0
  }
  self.editor.offset_to_pos(offset)
}

///|
/// Complete state of the `mwcz` desktop code editor showcase.
/// `revision` only advances on real state mutations so idle frames skip redraw.
pub struct Workspace {
  tree : @widget.TreeView
  buffers : Array[Buffer]
  mut active : Int32
  palette : @widget.CommandPalette
  mut palette_query : String
  split : @widget.SplitState
  mut mode : RenderMode
  mut theme : @style.ThemeMode
  local_hour : Int32
  mut status : String
  mut revision : Int32
  mut idle_ticks : Int32
}

///|
/// Builds the default `mwcz` workspace preloaded with a small MoonBit project.
pub fn Workspace::demo(mode~ : RenderMode = Dual) -> Workspace {
  let roots = [
    @widget.TreeNode::new("dir:root", "mwcz-demo", children=[
      @widget.TreeNode::new("moon.mod", "moon.mod"),
      @widget.TreeNode::new("src/main.mbt", "src/main.mbt"),
      @widget.TreeNode::new("src/render.mbt", "src/render.mbt"),
      @widget.TreeNode::new("src/shader.wgsl", "src/shader.wgsl"),
      @widget.TreeNode::new("README.md", "README.md"),
    ]),
  ]
  let tree = @widget.TreeView::new(roots)
  ignore(tree.toggle("dir:root"))
  tree.select(Some("src/main.mbt"))
  let buffers = [
    Buffer::new(
      "moon.mod", "moon.mod", "name = \"demo/mwcz\"\nversion = \"0.1.0\"\nlicense = \"Apache-2.0\"\nsource = \"src\"\n",
    ),
    Buffer::new(
      "src/main.mbt", "main.mbt", "///|\nfn main {\n  let frame = build_frame(state)\n  let report = engine.present(frame)\n  println(report.summary())\n}\n",
    ),
    Buffer::new(
      "src/render.mbt", "render.mbt", "///|\npub fn render_dual(frame : Frame) -> Report {\n  let cpu = soft.draw(frame)\n  let gpu = batch.lower(frame)\n  Report::pair(cpu, gpu)\n}\n",
    ),
    Buffer::new(
      "src/shader.wgsl", "shader.wgsl", "@fragment\nfn fs_main(in : Vary) -> @location(0) vec4<f32> {\n  return in.color;\n}\n",
    ),
    Buffer::new(
      "README.md", "README.md", "# mwcz\n\nDual CPU (moongfx/soft) and GPU (moongfx/gpu + wgpu) editor.\n",
    ),
  ]
  let commands : Array[@widget.PaletteItem] = [
    {
      id: "render.cpu",
      label: "Render: Switch to CPU (moongfx/soft)",
      shortcut: Some("Ctrl+1"),
      mru_rank: 5,
    },
    {
      id: "render.gpu",
      label: "Render: Switch to GPU (moongfx/gpu)",
      shortcut: Some("Ctrl+2"),
      mru_rank: 4,
    },
    {
      id: "render.dual",
      label: "Render: Switch to Dual C+G",
      shortcut: Some("Ctrl+3"),
      mru_rank: 6,
    },
    {
      id: "theme.cycle",
      label: "Theme: Cycle System/Light/Dark/Scheduled",
      shortcut: Some("Ctrl+T"),
      mru_rank: 3,
    },
    {
      id: "editor.undo",
      label: "Editor: Undo",
      shortcut: Some("Ctrl+Z"),
      mru_rank: 2,
    },
    {
      id: "editor.redo",
      label: "Editor: Redo",
      shortcut: Some("Ctrl+Y"),
      mru_rank: 1,
    },
    {
      id: "split.reset",
      label: "Layout: Reset Sidebar Split",
      shortcut: Some("Ctrl+0"),
      mru_rank: 0,
    },
    {
      id: "export.png",
      label: "Output: Snapshot CPU Frame as PNG",
      shortcut: Some("Ctrl+S"),
      mru_rank: 2,
    },
  ]
  {
    tree,
    buffers,
    active: 1,
    palette: @widget.CommandPalette::new(commands, open=false),
    palette_query: "",
    split: @widget.SplitState::new(default_ratio=0.24, vertical=true),
    mode,
    theme: @style.ThemeMode::Dark,
    local_hour: 20,
    status: "Ready",
    revision: 1,
    idle_ticks: 0,
  }
}

///|
/// Marks the workspace dirty so the dual engine re-renders the next frame.
fn Workspace::touch(self : Workspace, msg : String) -> Unit {
  self.status = msg
  self.revision = self.revision + 1
}

///|
/// Records an idle tick without advancing `revision`.
pub fn Workspace::idle_tick(self : Workspace) -> Unit {
  self.idle_ticks = self.idle_ticks + 1
}

///|
/// Returns the currently focused file buffer.
pub fn Workspace::active_buffer(self : Workspace) -> Buffer {
  self.buffers[self.active]
}

///|
/// Tab titles for the editor tab bar.
pub fn Workspace::tab_titles(self : Workspace) -> Array[String] {
  let out : Array[String] = Array(capacity=self.buffers.length())
  for buf in self.buffers {
    if buf.dirty {
      out.push(buf.title + " *")
    } else {
      out.push(buf.title)
    }
  }
  out
}

///|
/// Switches active tab by index and syncs the explorer selection.
pub fn Workspace::select_tab(self : Workspace, index : Int32) -> Unit {
  let n = self.buffers.length()
  if index < 0 || index >= n || index == self.active {
    return
  }
  self.active = index
  self.tree.select(Some(self.buffers[index].path))
  self.touch("Opened " + self.buffers[index].path)
}

///|
/// Inserts text at all active carets in the current buffer.
pub fn Workspace::insert_text(self : Workspace, text : String) -> Unit {
  let buf = self.active_buffer()
  buf.editor.insert_all(text)
  buf.dirty = true
  self.touch("Edited " + buf.title)
}

///|
/// Undoes the last edit in the current buffer.
pub fn Workspace::undo(self : Workspace) -> Bool {
  let buf = self.active_buffer()
  if buf.editor.undo() {
    self.touch("Undo " + buf.title)
    true
  } else {
    false
  }
}

///|
/// Redoes the last undone edit in the current buffer.
pub fn Workspace::redo(self : Workspace) -> Bool {
  let buf = self.active_buffer()
  if buf.editor.redo() {
    self.touch("Redo " + buf.title)
    true
  } else {
    false
  }
}

///|
/// Switches the rendering mode (`Cpu`, `Gpu`, or `Dual`).
pub fn Workspace::set_mode(self : Workspace, mode : RenderMode) -> Unit {
  if self.mode == mode {
    return
  }
  self.mode = mode
  self.touch("Mode -> " + mode.label())
}

///|
/// Cycles the 4-state theme mode (`System` -> `Light` -> `Dark` -> `Scheduled`).
pub fn Workspace::cycle_theme(self : Workspace) -> Unit {
  self.theme = match self.theme {
    @style.ThemeMode::System => @style.ThemeMode::Light
    @style.ThemeMode::Light => @style.ThemeMode::Dark
    @style.ThemeMode::Dark => @style.ThemeMode::Scheduled
    @style.ThemeMode::Scheduled => @style.ThemeMode::System
    @style.ThemeMode::HighContrast => @style.ThemeMode::System
  }
  self.touch("Theme updated")
}

///|
/// Resolves the concrete theme kind from the 4-state theme mode.
pub fn Workspace::theme_kind(self : Workspace) -> @style.ThemeKind {
  @style.resolve_theme(self.theme, system_dark=true, local_hour=self.local_hour)
}

///|
/// Returns Oklch-derived WCAG-checked theme tokens for the active theme.
pub fn Workspace::tokens(self : Workspace) -> @style.ThemeTokens {
  @style.oklch_tokens(self.theme_kind(), hue=250.0)
}

///|
/// Opens or closes the fuzzy command palette.
pub fn Workspace::set_palette_open(
  self : Workspace,
  open : Bool,
  query~ : String = "",
) -> Unit {
  if self.palette.open == open && self.palette_query == query {
    return
  }
  self.palette.set_open(open)
  self.palette_query = query
  self.touch(
    if open {
      "Command palette open"
    } else {
      "Command palette closed"
    },
  )
}

///|
/// Runs a built-in command id from the command palette.
pub fn Workspace::exec_command(self : Workspace, id : String) -> Bool {
  match id {
    "render.cpu" => {
      self.set_mode(Cpu)
      true
    }
    "render.gpu" => {
      self.set_mode(Gpu)
      true
    }
    "render.dual" => {
      self.set_mode(Dual)
      true
    }
    "theme.cycle" => {
      self.cycle_theme()
      true
    }
    "editor.undo" => self.undo()
    "editor.redo" => self.redo()
    "split.reset" => {
      ignore(self.split.reset())
      self.touch("Sidebar split reset")
      true
    }
    _ => false
  }
}

///|
/// Returns keyword syntax highlight spans for the active buffer.
pub fn Workspace::highlight_spans(self : Workspace) -> Array[@text.Span] {
  let kw = @text.KeywordHighlighter::new([
    "fn", "let", "mut", "pub", "struct", "enum", "match", "if", "else", "return",
    "true", "false",
  ])
  self.active_buffer().editor.highlight(kw)
}
