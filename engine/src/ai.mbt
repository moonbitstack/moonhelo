///|
/// Evaluates a 3-cell Marimo-style reactive DAG: n -> mean_est -> score.
#export_name("ai_eval_dag")
pub fn ai_eval_dag(samples : Int, temp_pct : Int) -> String {
  let n = if samples < 1 { 1 } else if samples > 10000 { 10000 } else { samples }
  let temp = temp_pct.to_double() / 100.0
  let mut sum = 0.0
  for i in 1..<=n {
    let x = ((i * 37) % 100).to_double() / 100.0
    sum = sum + x
  }
  let mean = sum / n.to_double()
  let scaled = mean * (1.0 - temp * 0.25)
  let pct = (scaled * 1000.0).to_int().to_double() / 10.0
  "cell[n]=\{n} -> cell[mean]=\{(mean * 100.0).to_int()}% -> cell[score]=\{pct}%"
}
