name = "moonbitstack/moonhelo"

version = "0.6.1"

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
  "moonbit",
]

description = "The end-to-end greet slice of the MoonBit backend stack: one .api spec is generated into a moonorm model by moonctl, routed by moonapi, assembled by moonzero, persisted through moonorm and moonsqlite, answered by mooncat, and described over gRPC and GraphQL from the same module. An example application, not a library."

source = "src"

import {
  "moonbitstack/moonasgi@0.12.0",
  "moonbitstack/moonapi@0.19.0",
  "moonbitstack/moonctl@0.13.3",
  "moonbitstack/moonorm@0.12.2",
  "moonbitstack/moondb@0.3.3",
  "moonbitstack/moonsqlite@0.4.3",
  "moonbitstack/mooncat@0.21.3",
  "moonbitstack/moonzero@0.16.0",
  "moonbitstack/moonrpc@0.22.4",
  "moonbitstack/moongql@0.11.3",
  "moonbitstack/moonhttp@0.16.2",
  "moonbitstack/moonjson@0.5.2",
  "moonbitstack/moonmuse@0.3.0",
  "moonbitstack/moonfetch@0.2.2",
  "moonbitstack/moonmcp@0.2.4",
  "moonbitstack/moonstate@0.2.3",
  "moonbitstack/moonlog@0.4.0",
  "moonbitlang/async@0.22.11",
}

rule(
  name: "orm",
  command: "moonx moonbitstack/moonorm/cmd/orm@0.12.2 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "sql",
  command: "moonx moonbitstack/moonorm/cmd/sql@0.12.2 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "routes",
  command: "moonx moonbitstack/moonapi/cmd/routes@0.19.0 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)
