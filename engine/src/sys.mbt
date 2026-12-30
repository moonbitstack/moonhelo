///|
/// Simulates a typed SimBus register transition (Idle=0, Open=1, Closed=2).
#export_name("sys_simbus_step")
pub fn sys_simbus_step(state : Int, ev : Int) -> String {
  let next = match (state, ev) {
    (0, 1) => 1
    (1, 2) => 2
    (2, 0) => 0
    _ => state
  }
  let name = if next == 0 { "Idle" } else if next == 1 { "Open" } else { "Closed" }
  let ro_err = if ev == 9 { " | RO write refused" } else { "" }
  "state=\{name}(\{next}) reg[0x04]=\{next << 1}\{ro_err}"
}
