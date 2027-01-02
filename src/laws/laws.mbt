///|
pub fn clamp_greet_limit(
  limit : Int32,
) -> Int32 where {
  proof_ensure: r => valid_greet_limit(r),
} {
  if limit < 1 {
    1
  } else if limit > 100 {
    100
  } else {
    limit
  }
}

///|
#proof_pure
pub fn all_backends_healthy(ready : Int32, total : Int32) -> Bool {
  total >= 1 && ready == total
}

///|
pub fn next_greet_offset(
  offset : Int32,
  count : Int32,
) -> Int32 where {
  proof_require: offset >= 0 && count >= 0,
  proof_ensure: r => r >= offset && r == offset + count,
} {
  offset + count
}

///|
#proof_pure
pub fn valid_track_count(tracks : Int32) -> Bool {
  tracks >= 1 && tracks <= 7
}

///|
pub fn clamp_track_index(
  idx : Int32,
) -> Int32 where {
  proof_ensure: r => r >= 0 && r < 7,
} {
  if idx < 0 {
    0
  } else if idx >= 7 {
    6
  } else {
    idx
  }
}

///|
#proof_pure
pub fn simbus_state_bounded(state : Int32) -> Bool {
  state >= 0 && state <= 2
}
