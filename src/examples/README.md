# Examples

Seven progressive runnable programs (`native` target).

| # | Example | Focus | Command |
|:--:|:--|:--|:--|
| 00 | [nine-in-one](00-nine-in-one/) | Pass one greeting through nine libraries in memory without sockets or disk | `moon run src/examples/00-nine-in-one --target native` |
| 01 | [lifecycle](01-lifecycle/) | Reverse shutdown hooks, HTTP/2 `GOAWAY` draining, and `moonstate` checkpoints | `moon run src/examples/01-lifecycle --target native` |
| 02 | [three-styles](02-three-styles/) | Same two routes as `#app.get` annotations, `View` types, and `app.get` functions | `moon run src/examples/02-three-styles --target native` |
| 03 | [three-ways-data](03-three-ways-data/) | Same SQLite row read via `#sql.select`, generated model, manual model, and raw SQL | `moon run src/examples/03-three-ways-data --target native` |
| 04 | [access-log](04-access-log/) | `moonzero` service assembly (`Server::new` and YAML `RestEngine`) + access logs | `moon run src/examples/04-access-log --target native` |
| 05 | [production](05-production/) | Schema validation, JWT, pagination, transactions, async queue, SSE, and metrics | `moon run src/examples/05-production --target native` |
| 06 | [clients](06-clients/) | Mount `/mcp` (`#mcp.tool`, `Provider`, `mcp.tool`) and call REST, GraphQL, and MCP | `moon run src/examples/06-clients --target native` |
