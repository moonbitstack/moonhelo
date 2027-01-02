<div align="center">

# MoonBit Stack Hello World (`moonhelo`)

**Seven-book interactive handbook and cross-library integration probe for MoonBit Stack.**

[![Check and Test](https://github.com/moonbitstack/moonhelo/actions/workflows/ci.yml/badge.svg)](https://github.com/moonbitstack/moonhelo/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](./LICENSE)

</div>

One greeting service built once and served over REST, OpenAPI 3.1, GraphQL, gRPC (h2c + Server Reflection), and MCP, alongside seven independent multi-chapter tutorial books (`Data Structures`, `Backend`, `Frontend & UI`, `Data Science`, `AI & Agents`, `Game Engines`, `Low-Level Drivers`). All dependencies resolve together in a single module so any cross-package version or contract mismatch fails CI immediately.

This repository is an application and interactive handbook, not a published library. It targets the `native` backend for TCP sockets and SQLite, and compiles `engine/` to JavaScript for in-browser interactive labs.

<!-- nocheck -->
```mermaid
flowchart LR
  api["src/spec/greet.api"] -->|"moonctl"| model["moonorm model<br/>src/genmodel"]
  model --> server["moonapi app<br/>+ moonzero assembly"]
  server -->|"mooncat"| http["HTTP :12000"]
  model -.->|"moonorm Session"| sqlite[("SQLite")]
  server --> gql["moongql<br/>/graphql"]
  server --> mcp["moonmcp<br/>/mcp"]
  http --- openapi["/openapi.json, /docs"]
  rpc["moonrpc<br/>h2c :12001"] --- grpc["greet.Greeter"]
```

## Libraries in the backend slice

| Stage | Library | Role in this repo |
|:--|:--|:--|
| spec | - | `src/spec/greet.api` and `src/spec/greet.proto` |
| codegen | [moonctl](https://github.com/moonbitstack/moonctl) | Generates `User` ORM model and migrations into `src/genmodel` |
| routing | [moonapi](https://github.com/moonbitstack/moonapi) | Routes (`#app.get`, `View`, `app.get`), middleware, SSE, OpenAPI (`/openapi.json`, `/docs`) |
| assembly | [moonzero](https://github.com/moonbitstack/moonzero) | Service config (`Server::new` / `RestConf::from_yaml`), groups, JWT, metrics, access logs |
| orm | [moonorm](https://github.com/moonbitstack/moonorm) | `#orm.table`, `#sql.select`, query builder, sessions, transactions |
| driver | [moonsqlite](https://github.com/moonbitstack/moonsqlite) | Embedded SQLite behind `&@moondb.Driver` |
| http | [mooncat](https://github.com/moonbitstack/mooncat) | Serves the assembled `AsgiApp` over native HTTP |
| contract | [moonasgi](https://github.com/moonbitstack/moonasgi) | Shared `Scope` / `Request` / `Response` / `AsgiApp` waist |
| graphql | [moongql](https://github.com/moonbitstack/moongql) | `Query.greeting` (`#gql.query`, SDL, and builder) at `/graphql` |
| grpc | [moonrpc](https://github.com/moonbitstack/moonrpc) | `greet.Greeter` (`#rpc.service` and wire handler) over h2c `:12001` with Server Reflection |
| prompts | [moonmuse](https://github.com/moonbitstack/moonmuse) | Prompt template + offline `Fake` provider in `src/examples/00-nine-in-one` |
| state | [moonstate](https://github.com/moonbitstack/moonstate) | Checkpointed `Interrupt` / `resume_with` workflow in `src/examples/01-lifecycle` |
| client | [moonfetch](https://github.com/moonbitstack/moonfetch) | Live HTTP and GraphQL client calls in `src/examples/06-clients` |
| mcp | [moonmcp](https://github.com/moonbitstack/moonmcp) | `/mcp` tool (`#mcp.tool`, `Provider`, and `mcp.tool`) + client in `src/examples/06-clients` |

## Quickstart

```console
$ moon run src/gen --target native
$ moon test --target native
$ moon run src/cmd/greet-server --target native &
$ curl -s localhost:12000/ping
pong
$ curl -s -XPOST localhost:12000/users -d '{"name":"Ada"}'
{"id":1,"name":"Ada"}
$ curl -s localhost:12000/users/1
{"id":1,"name":"Ada"}
$ curl -s localhost:12000/openapi.json
$ curl -s -XPOST localhost:12000/graphql \
    -H 'content-type: application/json' \
    -d '{"query":"{ greeting(name: \"Ada\") }"}'
{"data":{"greeting":"Hello, Ada"}}
```

Test routes directly in memory without opening a socket:

```moonbit
let app = @moonapi.App::new()
app.get("/ping", _ctx => @moonapi.text(200, "pong"))
let reply = app.handle({
  http_method: "GET",
  path: "/ping",
  query_string: b"",
  headers: [],
  body: b"",
})
assert_eq(reply.status, 200)
assert_eq(@utf8.decode_lossy(reply.body), "pong")
```

## Layout

```console
docs/                 generated bilingual course site (7 independent books, 38 chapters, 6 compiled JS labs)
e2e/                  Playwright + Midscene black-box browser & live-server tests
engine/               MoonBit sandbox functions compiled to JS for interactive labs
examples/
  dbmux/              terminal database workbench (moonetui + moondb)
  mwcz/               dual CPU/GPU code editor (moonegui + moonsurf + moongfx)
scripts/              site generator, snippet compiler checks, Python wire client
src/
  cmd/greet-server/   HTTP (:12000) + h2c gRPC (:12001) binary
  examples/           00-nine-in-one .. 06-clients progressive runnable tours
  gen/                invokes moonctl on src/spec/greet.api
  genmodel/           generated #orm.table model, expansion, and migrations
  laws/               Z3 formal proofs (`moon prove src/laws`)
  rpc/                gRPC service (#rpc.service + wire codecs + reflection)
  server/             REST, OpenAPI, and GraphQL (#gql.query + SDL + builder)
  spec/               greet.api and greet.proto contracts
```

See [scripts/course.md](scripts/course.md) for adding books, chapters, skins, chapter-local paradigm switchers, and interactive lab guides.

## Run progressive examples

```console
$ moon run src/examples/00-nine-in-one --target native
$ moon run src/examples/01-lifecycle --target native
$ moon run src/examples/02-three-styles --target native
$ moon run src/examples/03-three-ways-data --target native
$ moon run src/examples/04-access-log --target native
$ moon run src/examples/05-production --target native
$ moon run src/examples/06-clients --target native
```

## License

Apache-2.0.
