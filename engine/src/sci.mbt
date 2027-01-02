///|
/// Computes summary statistics and a trailing moving-average peak over a deterministic signal.
#export_name("sci_series_stats")
pub fn sci_series_stats(rows : Int32, window : Int32) -> String {
  let n = if rows < 4 { 4 } else if rows > 64 { 64 } else { rows }
  let w = if window < 1 { 1 } else if window > 8 { 8 } else { window }
  let xs = Array::make(n, 0.0)
  let mut sum = 0.0
  let mut sq = 0.0
  for i in 0..<n {
    let v = ((i * 29 + 17) % 100).to_double()
    xs[i] = v
    sum = sum + v
    sq = sq + v * v
  }
  let mut peak = 0.0
  for i in 0..<n {
    let start = if i + 1 < w { 0 } else { i + 1 - w }
    let mut acc = 0.0
    for j in start..<=i {
      acc = acc + xs[j]
    }
    let avg = acc / (i - start + 1).to_double()
    if avg > peak {
      peak = avg
    }
  }
  let mean10 = (sum / n.to_double() * 10.0).to_int()
  let peak10 = (peak * 10.0).to_int()
  let rms10 = ((sq / n.to_double()).sqrt() * 10.0).to_int()
  "rows=\{n} win=\{w} mean=\{mean10 / 10}.\{mean10 % 10} peak=\{peak10 / 10}.\{peak10 % 10} rms=\{rms10 / 10}.\{rms10 % 10}"
}
