///|
/// The `HelloRequest { string name = 1 }` wire bytes for `name`.
pub fn hello_request(name : String) -> Bytes {
  let w = @pwire.Writer::new()
  w.string_(1, name)
  w.to_bytes()
}

///|
/// Read `name` (field 1) out of a `HelloRequest`.
pub fn parse_hello_request(body : Bytes) -> String raise @pwire.Refused {
  let r = @pwire.Reader::new(body)
  let mut name = ""
  while !r.eof() {
    match r.read_tag() {
      (1, LengthDelimited) => name = r.read_string()
      (_, w) => r.skip(w)
    }
  }
  name
}

///|
/// The `HelloReply { string message = 1 }` wire bytes for `message`.
pub fn hello_reply(message : String) -> Bytes {
  let w = @pwire.Writer::new()
  w.string_(1, message)
  w.to_bytes()
}

///|
/// Read `message` (field 1) out of a `HelloReply`.
pub fn parse_hello_reply(body : Bytes) -> String raise @pwire.Refused {
  let r = @pwire.Reader::new(body)
  let mut message = ""
  while !r.eof() {
    match r.read_tag() {
      (1, LengthDelimited) => message = r.read_string()
      (_, w) => r.skip(w)
    }
  }
  message
}

///|
/// The greet.Greeter/SayHello handler: greet the request's name. A malformed
/// request decodes to an empty name and still gets a reply.
fn say_hello(request : Bytes) -> Bytes {
  let name = parse_hello_request(request) catch { _ => "" }
  hello_reply("Hello, " + name)
}

///|
fn string_field(name : String, number : Int32) -> @desc.FieldDescriptorProto {
  {
    name,
    number,
    label: 1,
    type_code: 9,
    type_name: None,
    json_name: Some(@desc.to_json_name(name)),
    default_value: None,
    oneof_index: None,
    proto3_optional: false,
    packed_off: false,
    extendee: None,
    features: @desc.features_auto,
    options: [],
  }
}

///|
fn simple_message(
  name : String,
  fields : Array[@desc.FieldDescriptorProto],
) -> @desc.DescriptorProto {
  {
    name,
    field: fields,
    nested_type: [],
    enum_type: [],
    extension: [],
    oneof_decl: [],
    reserved_range: [],
    reserved_name: [],
    extension_range: [],
    map_entry: false,
    features: @desc.features_auto,
    options: [],
  }
}

///|
/// The `greet.proto` descriptor, registered with reflection so a client can
/// discover greet.Greeter and its messages over the wire.
fn greet_descriptor() -> @reflect.FileDescriptor {
  let proto : @desc.FileDescriptorProto = {
    name: "greet.proto",
    package_name: "greet",
    syntax: "proto3",
    message_type: [
      simple_message("HelloRequest", [string_field("name", 1)]),
      simple_message("HelloReply", [string_field("message", 1)]),
    ],
    enum_type: [],
    service: [
      {
        name: "Greeter",
        methods: [
          {
            name: "SayHello",
            input_type: ".greet.HelloRequest",
            output_type: ".greet.HelloReply",
            client_streaming: false,
            server_streaming: false,
          },
        ],
      },
    ],
    extension: [],
    dependency: [],
    public_dependency: [],
    edition: None,
    features: @desc.features_auto,
    options: [],
  }
  @desc.build_file(proto) catch {
    e => abort("invalid greet.proto descriptor: \{e}")
  }
}

///|
/// Serve greet.Greeter over h2c with Server Reflection registered, blocking in
/// the accept loop until the running task is cancelled.
pub async fn serve_greet_grpc(
  host~ : String = "127.0.0.1",
  port~ : Int32 = 12001,
) -> Unit {
  let server = @net.GrpcServer::new()
  server.register("/greet.Greeter/SayHello", say_hello)
  let refl = @moonrpc.ReflectionService::new()
  refl.add_file(greet_descriptor())
  server.register_reflection(refl)
  server.serve(host~, port~)
}
