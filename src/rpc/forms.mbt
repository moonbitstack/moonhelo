///|
#proto.message(pkg="greet")
pub struct HelloRequest {
  mut name : String
}

///|
#proto.message(pkg="greet")
pub struct HelloReply {
  mut message : String
}

///|
#rpc.service(name="greet.Greeter")
pub struct Greeter {
  prefix : String
}

///|
#rpc.method
fn Greeter::say_hello(self : Greeter, req : HelloRequest) -> HelloReply {
  { message: self.prefix + ", " + req.name, }
}

///|
pub fn wire_annotated_greeter(server : @net.GrpcServer) -> Unit {
  Greeter::{ prefix: "Hello", }.register(server)
}
