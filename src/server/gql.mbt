///|
/// The greet GraphQL schema: `type Query { greeting(name: String!): String! }`.
fn gql_schema() -> @moongql.Schema {
  let schema = @moongql.Schema::new()
  let query = schema.object("Query")
  query.field_args(
    "greeting",
    [("name", NonNull(Scalar("String")))],
    NonNull(Scalar("String")),
  )
  schema
}

///|
/// The greet resolvers: `Query.greeting` greets its `name` argument.
fn gql_resolvers() -> @moongql.Resolvers {
  let resolvers = @moongql.Resolvers::new()
  resolvers.field("Query", "greeting", info => {
    let name = match info.arg("name") {
      String(s) => s
      _ => ""
    }
    Json("Hello, " + name)
  })
  resolvers
}

///|
/// Schema-first GraphQL handler parsed from SDL.
pub fn sdl_gql_handler() -> @moonasgi.Handler raise {
  let schema = @moongql.Schema::of_sdl(
    "type Query { greeting(name: String!): String! }",
  )
  @moongql.graphql_handler(schema, gql_resolvers())
}

///|
/// The moongql request handler for the greet schema: `(Request) -> Response`,
/// executing a query on `POST /graphql` and serving GraphiQL on `GET`. Mounted as
/// a route on the same moonapi app mooncat serves, so GraphQL rides the shared
/// moonasgi transport rather than a second HTTP server.
fn gql_handler() -> @moonasgi.Handler {
  @moongql.graphql_handler(gql_schema(), gql_resolvers())
}
