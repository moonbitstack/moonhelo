///|
/// Projects a counter and accent hue into a reactive UI snapshot string.
#export_name("ui_render")
pub fn ui_render(count : Int, mode : Int) -> String {
  let label = if mode == 0 {
    "HTML DOM"
  } else if mode == 1 {
    "Canvas 2D"
  } else {
    "Terminal Cell"
  }
  let bar_len = if count < 0 { 0 } else if count > 12 { 12 } else { count }
  let bar = StringBuilder()
  for _ in 0..<bar_len {
    bar.write_char('█')
  }
  for _ in bar_len..<12 {
    bar.write_char('░')
  }
  "[\{label}] count=\{count} meter=\{bar.to_string()}"
}
