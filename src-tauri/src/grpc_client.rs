use bytes::{Buf, BufMut, Bytes};
use prost::Message;
use prost_reflect::{DescriptorPool, DynamicMessage, MethodDescriptor};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::str::FromStr;
use std::time::{Duration, Instant};
use tonic::codec::{Codec, DecodeBuf, Decoder, EncodeBuf, Encoder};
use tonic::metadata::{Ascii, MetadataKey, MetadataValue};
use tonic::transport::{Certificate, Channel, ClientTlsConfig, Endpoint};
use tonic::{Request, Status};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GrpcRequest {
    pub url: String,
    pub service_method: String,
    pub proto_definition: String,
    pub request_message: String,
    #[serde(default)]
    pub metadata: HashMap<String, String>,
    #[serde(default)]
    pub verify_ssl_certificate: bool,
    #[serde(default)]
    pub ca_certificates: Vec<String>,
    #[serde(default = "default_timeout_ms")]
    pub timeout_ms: u64,
}

fn default_timeout_ms() -> u64 {
    30_000
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GrpcResponse {
    pub status: u16,
    pub status_text: String,
    pub elapsed_ms: u64,
    pub headers: HashMap<String, String>,
    pub set_cookies: Vec<String>,
    pub body: String,
    pub body_base64: Option<String>,
    pub is_binary: bool,
    pub body_size: usize,
}

#[derive(Default)]
struct RawBytesCodec;

#[derive(Default)]
struct RawBytesEncoder;

#[derive(Default)]
struct RawBytesDecoder;

impl Codec for RawBytesCodec {
    type Encode = Bytes;
    type Decode = Bytes;
    type Encoder = RawBytesEncoder;
    type Decoder = RawBytesDecoder;

    fn encoder(&mut self) -> Self::Encoder {
        RawBytesEncoder
    }

    fn decoder(&mut self) -> Self::Decoder {
        RawBytesDecoder
    }
}

impl Encoder for RawBytesEncoder {
    type Item = Bytes;
    type Error = Status;

    fn encode(
        &mut self,
        item: Self::Item,
        destination: &mut EncodeBuf<'_>,
    ) -> Result<(), Self::Error> {
        destination.put(item);
        Ok(())
    }
}

impl Decoder for RawBytesDecoder {
    type Item = Bytes;
    type Error = Status;

    fn decode(&mut self, source: &mut DecodeBuf<'_>) -> Result<Option<Self::Item>, Self::Error> {
        Ok(Some(source.copy_to_bytes(source.remaining())))
    }
}

fn compile_proto(definition: &str) -> Result<DescriptorPool, String> {
    if definition.trim().is_empty() {
        return Err("A protobuf definition is required for a gRPC request.".to_string());
    }

    let directory = tempfile::tempdir()
        .map_err(|error| format!("Unable to prepare the protobuf definition: {error}"))?;
    let proto_path = directory.path().join("request.proto");
    std::fs::write(&proto_path, definition)
        .map_err(|error| format!("Unable to prepare the protobuf definition: {error}"))?;
    let descriptor_set = protox::compile([&proto_path], [directory.path()])
        .map_err(|error| format!("Invalid protobuf definition: {error}"))?;
    DescriptorPool::from_file_descriptor_set(descriptor_set)
        .map_err(|error| format!("Invalid protobuf descriptors: {error}"))
}

fn find_method(pool: &DescriptorPool, service_method: &str) -> Result<MethodDescriptor, String> {
    let normalized = service_method.trim().trim_matches('/');
    let (service_name, method_name) = normalized
        .rsplit_once('/')
        .ok_or_else(|| "The gRPC method must use the format package.Service/Method.".to_string())?;
    let service = pool.get_service_by_name(service_name).ok_or_else(|| {
        format!("Service '{service_name}' was not found in the protobuf definition.")
    })?;
    let method = service
        .methods()
        .find(|method| method.name() == method_name)
        .ok_or_else(|| {
            format!("Method '{method_name}' was not found in service '{service_name}'.")
        })?;
    Ok(method)
}

fn parse_request_message(method: &MethodDescriptor, json: &str) -> Result<Bytes, String> {
    let mut deserializer = serde_json::Deserializer::from_str(json);
    let message = DynamicMessage::deserialize(method.input(), &mut deserializer)
        .map_err(|error| format!("Invalid gRPC request message: {error}"))?;
    let mut encoded = Vec::new();
    message
        .encode(&mut encoded)
        .map_err(|error| format!("Unable to encode the gRPC request: {error}"))?;
    Ok(Bytes::from(encoded))
}

fn normalize_endpoint(url: &str) -> Result<String, String> {
    let url = url.trim().trim_end_matches('/');
    if url.is_empty() {
        return Err("A gRPC endpoint URL is required.".to_string());
    }
    if url.starts_with("http://") || url.starts_with("https://") {
        Ok(url.to_string())
    } else {
        Ok(format!("https://{url}"))
    }
}

async fn connect(request: &GrpcRequest) -> Result<Channel, String> {
    let endpoint_url = normalize_endpoint(&request.url)?;
    let uses_tls = endpoint_url.starts_with("https://");
    let mut endpoint = Endpoint::from_shared(endpoint_url)
        .map_err(|error| format!("Invalid gRPC endpoint: {error}"))?;
    if request.timeout_ms > 0 {
        let timeout = Duration::from_millis(request.timeout_ms);
        endpoint = endpoint.connect_timeout(timeout).timeout(timeout);
    }

    if uses_tls {
        let mut tls = ClientTlsConfig::new().with_native_roots();
        for certificate in &request.ca_certificates {
            tls = tls.ca_certificate(Certificate::from_pem(certificate.as_bytes()));
        }
        if !request.verify_ssl_certificate {
            return Err(
                "Disabling TLS certificate verification is not supported for gRPC requests."
                    .to_string(),
            );
        }
        endpoint = endpoint
            .tls_config(tls)
            .map_err(|error| format!("Unable to configure gRPC TLS: {error}"))?;
    }

    endpoint
        .connect()
        .await
        .map_err(|error| format!("Unable to connect to the gRPC endpoint: {error}"))
}

fn insert_metadata(
    request: &mut Request<Bytes>,
    metadata: &HashMap<String, String>,
) -> Result<(), String> {
    for (name, value) in metadata {
        let key = MetadataKey::<Ascii>::from_str(name)
            .map_err(|error| format!("Invalid gRPC metadata key '{name}': {error}"))?;
        let value = MetadataValue::<Ascii>::from_str(value)
            .map_err(|error| format!("Invalid gRPC metadata value for '{name}': {error}"))?;
        request.metadata_mut().insert(key, value);
    }
    Ok(())
}

#[tauri::command]
pub async fn send_grpc_request(request: GrpcRequest) -> Result<GrpcResponse, String> {
    let pool = compile_proto(&request.proto_definition)?;
    let method = find_method(&pool, &request.service_method)?;
    if method.is_client_streaming() || method.is_server_streaming() {
        return Err("Streaming gRPC methods are not supported by the flow runner yet.".to_string());
    }

    let payload = parse_request_message(&method, &request.request_message)?;
    let channel = connect(&request).await?;
    let path = http::uri::PathAndQuery::from_str(&format!(
        "/{}/{}",
        method.parent_service().full_name(),
        method.name()
    ))
    .map_err(|error| format!("Invalid gRPC method path: {error}"))?;
    let mut grpc_request = Request::new(payload);
    insert_metadata(&mut grpc_request, &request.metadata)?;

    let started_at = Instant::now();
    let mut client = tonic::client::Grpc::new(channel);
    client
        .ready()
        .await
        .map_err(|error| format!("gRPC transport is not ready: {error}"))?;
    let response = client
        .unary(grpc_request, path, RawBytesCodec)
        .await
        .map_err(|status| format!("gRPC {}: {}", status.code(), status.message()))?;
    let elapsed_ms = started_at.elapsed().as_millis() as u64;

    let mut headers = HashMap::new();
    for item in response.metadata().iter() {
        match item {
            tonic::metadata::KeyAndValueRef::Ascii(key, value) => {
                if let Ok(value) = value.to_str() {
                    headers.insert(key.to_string(), value.to_string());
                }
            }
            tonic::metadata::KeyAndValueRef::Binary(_, _) => {}
        }
    }
    headers.insert("content-type".to_string(), "application/grpc".to_string());

    let response_message = DynamicMessage::decode(method.output(), response.into_inner())
        .map_err(|error| format!("Unable to decode the gRPC response: {error}"))?;
    let body = serde_json::to_string_pretty(&response_message)
        .map_err(|error| format!("Unable to format the gRPC response: {error}"))?;
    let body_size = body.len();

    Ok(GrpcResponse {
        status: 200,
        status_text: "gRPC OK".to_string(),
        elapsed_ms,
        headers,
        set_cookies: Vec::new(),
        body,
        body_base64: None,
        is_binary: false,
        body_size,
    })
}

#[cfg(test)]
mod tests {
    use super::{
        compile_proto, find_method, parse_request_message, send_grpc_request, GrpcRequest,
    };
    use std::collections::HashMap;

    const PROTO: &str = r#"
        syntax = "proto3";
        package example.v1;

        message EchoRequest {
          string message = 1;
          int32 count = 2;
        }

        message EchoResponse {
          string message = 1;
        }

        service EchoService {
          rpc Echo(EchoRequest) returns (EchoResponse);
        }
    "#;

    #[test]
    fn compiles_and_encodes_dynamic_unary_request() {
        let pool = compile_proto(PROTO).expect("proto should compile");
        let method =
            find_method(&pool, "example.v1.EchoService/Echo").expect("method should exist");
        let encoded = parse_request_message(&method, r#"{"message":"hello","count":2}"#)
            .expect("JSON should encode");

        assert!(!encoded.is_empty());
    }

    #[test]
    fn rejects_unknown_rpc_method() {
        let pool = compile_proto(PROTO).expect("proto should compile");
        let error = find_method(&pool, "example.v1.EchoService/Missing")
            .expect_err("unknown method should fail");

        assert!(error.contains("was not found"));
    }

    #[tokio::test]
    #[ignore = "requires the public grpcb.in service"]
    async fn calls_a_public_grpc_endpoint() {
        let response = send_grpc_request(GrpcRequest {
            url: "https://grpcb.in:9001".to_string(),
            service_method: "grpcbin.GRPCBin/DummyUnary".to_string(),
            proto_definition: r#"
                syntax = "proto3";
                package grpcbin;
                service GRPCBin {
                  rpc DummyUnary(DummyMessage) returns (DummyMessage);
                }
                message DummyMessage {
                  string f_string = 1;
                  int32 f_int32 = 3;
                }
            "#
            .to_string(),
            request_message: r#"{"fString":"flow runner","fInt32":42}"#.to_string(),
            metadata: HashMap::new(),
            verify_ssl_certificate: true,
            ca_certificates: Vec::new(),
            timeout_ms: 10_000,
        })
        .await
        .expect("public gRPC request should succeed");

        assert!(response.body.contains("flow runner"));
        assert!(response.body.contains("42"));
    }
}
