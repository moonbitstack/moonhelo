///|
test "moonhelo formal laws" {
  assert_eq(@laws.clamp_greet_limit(0), 1)
  assert_eq(@laws.clamp_greet_limit(500), 100)
  assert_eq(@laws.clamp_greet_limit(20), 20)
  assert_true(@laws.all_backends_healthy(3, 3))
  assert_false(@laws.all_backends_healthy(2, 3))
  assert_eq(@laws.next_greet_offset(10, 5), 15)
  assert_true(@laws.valid_track_count(7))
  assert_false(@laws.valid_track_count(8))
  assert_eq(@laws.clamp_track_index(-2), 0)
  assert_eq(@laws.clamp_track_index(9), 6)
}
