///|
/// Computes Dijkstra shortest path distance on a 5-node demo graph.
#export_name("stl_shortest_path")
pub fn stl_shortest_path(target : Int) -> String {
  let n = 5
  let dest = if target < 0 { 0 } else if target >= n { n - 1 } else { target }
  let inf = 1_000_000
  let dist = Array::make(n, inf)
  let used = Array::make(n, false)
  let adj : Array[Array[(Int, Int)]] = [
    [(1, 2), (2, 5)],
    [(2, 1), (3, 4)],
    [(3, 1), (4, 6)],
    [(4, 2)],
    [],
  ]
  dist[0] = 0
  for _ in 0..<n {
    let mut u = -1
    let mut best = inf
    for i in 0..<n {
      if !used[i] && dist[i] < best {
        best = dist[i]
        u = i
      }
    }
    if u < 0 {
      break
    }
    used[u] = true
    for edge in adj[u] {
      let (v, w) = edge
      if dist[u] + w < dist[v] {
        dist[v] = dist[u] + w
      }
    }
  }
  "arena[5] dist(0 -> \{dest}) = \{dist[dest]}"
}
