///|
/// Advances a deterministic fixed-step simulation and emits an FNV-style hash.
#export_name("game_step_hash")
pub fn game_step_hash(frames : Int, input_dx : Int) -> String {
  let steps = if frames < 0 { 0 } else if frames > 240 { 240 } else { frames }
  let mut pos_x = 0
  let mut vel_x = 0
  let mut h = 2166136261U
  for _ in 0..<steps {
    vel_x = vel_x + input_dx
    pos_x = pos_x + vel_x
    h = (h ^ pos_x.reinterpret_as_uint()) * 16777619U
    h = (h ^ vel_x.reinterpret_as_uint()) * 16777619U
  }
  "frame=\{steps} pos=\{pos_x} vel=\{vel_x} hash=\{h}"
}
