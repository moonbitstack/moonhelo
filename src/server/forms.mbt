///|
#gql.query
pub fn greeting(name : String) -> String {
  "Hello, " + name
}

///|
pub fn annotated_gql_handler() -> @moonasgi.Handler {
  let schema = @moongql.Schema::new()
  let resolvers = @moongql.Resolvers::new()
  register(schema, resolvers)
  @moongql.graphql_handler(schema, resolvers)
}
