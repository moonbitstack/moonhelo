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
  "moonbitstack/moonasgi@0.15.4",
  "moonbitstack/moonapi@0.25.1",
  "moonbitstack/moonctl@0.17.1",
  "moonbitstack/moonorm@0.16.1",
  "moonbitstack/moondb@0.5.3",
  "moonbitstack/moonsqlite@0.5.3",
  "moonbitstack/mooncat@0.24.4",
  "moonbitstack/moonzero@0.19.1",
  "moonbitstack/moonrpc@0.26.1",
  "moonbitstack/moonproto@0.4.4",
  "moonbitstack/moongql@0.15.1",
  "moonbitstack/moonhttp@0.19.1",
  "moonbitstack/moonjson@0.7.0",
  "moonbitstack/moonmuse@0.4.2",
  "moonbitstack/moonfetch@0.5.0",
  "moonbitstack/moonmcp@0.3.4",
  "moonbitstack/moonstate@0.3.2",
  "moonbitstack/moonlog@0.7.1",
  "moonbitlang/async@0.22.11",
}

rule(
  name: "orm",
  command: "moonx moonbitstack/moonorm/cmd/orm@0.16.1 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "sql",
  command: "moonx moonbitstack/moonorm/cmd/sql@0.16.1 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "routes",
  command: "moonx moonbitstack/moonapi/cmd/routes@0.25.1 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)
