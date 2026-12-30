# mwcz

`cpui/winc`-style desktop code editor example built on MoonStack, demonstrating dual **CPU (`C`)** and **GPU (`G`)** rendering from a single `@moonsurf/spec.Frame`.

## Architecture

- **`src/model/`**: `Workspace`, `Buffer` (`@moonegui/widget.CodeEditor`), project `TreeView`, `CommandPalette`, `SplitState`, 4-state `ThemeMode` (`oklch_tokens`), and dirty-`revision` tracking so idle frames perform zero redraws.
- **`src/ui/`**: Immediate-mode UI projection via `@moonegui/surf.EguiApp` emitting a single backend-agnostic `@moonsurf/spec.Frame`.
- **`src/render/cpu.mbt`**: Pure-CPU software rasterizer using `@moongfx/surf.SoftSurfBackend` (`@moongfx/soft.Surface`) with `@moonimage/raster.Image` and `@moonapp.Frame` conversion — zero GPU context required.
- **`src/render/gpu.mbt`**: GPU batch & tile lowering using `@moongfx/gpu.BatchBuilder`, `@moongfx/wgpu.TileGrid`, and `@moongfx/wgpu.{path_wgsl, glyph_wgsl}` over the exact same `DrawCmd` stream.
- **`src/render/dual.mbt`**: `DualEngine` supporting runtime `Cpu` / `Gpu` / `Dual` switching and dirty-revision idle frame skipping.

## Run

```sh
moon check --target native --deny-warn
moon test --target native
moon run src/main --target native -- --mode dual
```
