name = "moonbitstack/moonhelo"

version = "0.6.5"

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
  "moonbitstack/moonasgi@0.13.4",
  "moonbitstack/moonapi@0.20.7",
  "moonbitstack/moonctl@0.14.9",
  "moonbitstack/moonorm@0.12.6",
  "moonbitstack/moondb@0.4.4",
  "moonbitstack/moonsqlite@0.4.5",
  "moonbitstack/mooncat@0.21.10",
  "moonbitstack/moonzero@0.16.7",
  "moonbitstack/moonrpc@0.22.11",
  "moonbitstack/moongql@0.12.6",
  "moonbitstack/moonhttp@0.16.3",
  "moonbitstack/moonjson@0.5.3",
  "moonbitstack/moonmuse@0.3.3",
  "moonbitstack/moonfetch@0.3.0",
  "moonbitstack/moonmcp@0.2.9",
  "moonbitstack/moonstate@0.2.7",
  "moonbitstack/moonlog@0.5.1",
  "moonbitlang/async@0.22.11",
}

rule(
  name: "orm",
  command: "moonx moonbitstack/moonorm/cmd/orm@0.12.6 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "sql",
  command: "moonx moonbitstack/moonorm/cmd/sql@0.12.6 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)

rule(
  name: "routes",
  command: "moonx moonbitstack/moonapi/cmd/routes@0.20.7 -C \"$mod_dir\" \"$input\" -o \"$output\"",
)
