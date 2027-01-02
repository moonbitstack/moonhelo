///|
struct GreetProvider {}

///|
impl @moonmcp.Provider for GreetProvider with fn tools(_self) {
  [
    @moonmcp.Tool::new(
      "greet",
      description="Greet someone by name",
      parameters={
        "type": "object",
        "properties": { "name": { "type": "string" } },
        "required": ["name"],
      },
      run_fn=args => {
        let name = match args.get("name") {
          Some(String(name)) => name
          _ => "stranger"
        }
        @moonmcp.ToolResult::new(content=[@moonmcp.text_block("Hello, " + name)])
      },
    ) catch {
      e => abort("greet: \{e}")
    },
  ]
}

///|
fn provider_greeter() -> @moonmcp.Server {
  let mcp = @moonmcp.Server::new("greet", version="0.1.0")
  mcp.add_provider(GreetProvider::{ })
  mcp
}
