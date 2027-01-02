///|
test "mcp annotation, provider and function servers register greet" {
  ignore(annotated_greeter())
  ignore(provider_greeter())
  ignore(greeter())
}
