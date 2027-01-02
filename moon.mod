name = "moonbitstack/moonhelo"

version = "0.6.7"

readme = "README.md"

repository = "https://github.com/moonbitstack/moonhelo"

license = "Apache-2.0"

keywords = [
  "example",
  "end-to-end",
  "full-stack",
  "web",
  "codegen",
  "goctl",
  "moonapi",
  "moonasgi",
  "moonzero",
  "moonorm",
  "mooncat",
  "moonrpc",
  "moongql",
  "moonmuse",
  "moonstate",
  "sqlite",
  "grpc",
  "graphql",
  "openapi",
  "rest",
  "http",
]

description = "The end-to-end greet slice of the MoonBit backend stack: one .api spec is generated into a moonorm model by moonctl, routed by moonapi, assembled by moonzero, persisted through moonorm and moonsqlite, answered by mooncat, and described over gRPC and GraphQL from the same module. An example application, not a library."

source = "src"

import {
  "moonbitstack/moonasgi@0.16.2",
  "moonbitstack/moonapi@0.26.2",
  "moonbitstack/moonctl@0.18.2",
  "moonbitstack/moonorm@0.18.0",
  "moonbitstack/moondb@0.6.1",
  "moonbitstack/moonsqlite@0.6.1",
  "moonbitstack/mooncat@0.26.2",
  "moonbitstack/moonzero@0.21.1",
  "moonbitstack/moonrpc@0.29.0",
  "moonbitstack/moonproto@0.5.1",
  "moonbitstack/moongql@0.16.1",
  "moonbitstack/moonhttp@0.20.1",
  "moonbitstack/moonjson@0.8.1",
  "moonbitstack/moonmuse@0.7.1",
  "moonbitstack/moonfetch@0.6.1",
  "moonbitstack/moonmcp@0.4.2",
  "moonbitstack/moonstate@0.5.1",
  "moonbitstack/moonlog@0.8.2",
  "moonbitlang/async@0.22.11",
}

rule(
  name: "orm",
  command: "moonx moonbitstack/moonorm/cmd/orm@0.17.0 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "sql",
  command: "moonx moonbitstack/moonorm/cmd/sql@0.17.0 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "routes",
  command: "moonx moonbitstack/moonapi/cmd/routes@0.26.1 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "gql",
  command: "moonx moonbitstack/moongql/cmd/gql@0.16.1 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "proto",
  command: "moonx moonbitstack/moonproto/cmd/proto@0.5.1 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "rpc",
  command: "moonx moonbitstack/moonrpc/cmd/rpc@0.29.0 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "mcp",
  command: "moonx moonbitstack/moonmcp/cmd/mcp@0.4.2 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)
