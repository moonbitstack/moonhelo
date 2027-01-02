///|
fn assemble_from_yaml(app : @moonapi.App) -> @moonasgi.AsgiApp raise {
  let yaml =
    #|Name: greet
    #|Host: 127.0.0.1
    #|Port: 12000
    #|Log:
    #|  Level: info
  let conf = @zero.RestConf::from_yaml(yaml)
  @zero.RestEngine::new(conf).build(app).to_asgi()
}
