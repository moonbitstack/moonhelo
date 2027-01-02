///|
#mcp.tool(description="Greet someone by name")
fn greet(name : String) -> String {
  "Hello, " + name
}

///|
fn annotated_greeter() -> @moonmcp.Server {
  let mcp = @moonmcp.Server::new("greet", version="0.1.0")
  register(mcp)
  mcp
}
