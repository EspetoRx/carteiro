use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use md5::{Digest, Md5};
use reqwest::{RequestBuilder, Url};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::State;
use tokio::sync::oneshot;

const KEYRING_SERVICE: &str = "com.lucascarvalho.carteiro.proxy";
const SECRET_KEYRING_SERVICE: &str = "com.lucascarvalho.carteiro.secrets";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequest {
    pub url: String,
    pub method: String,
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
    pub body_base64: Option<String>,
    pub auth: Option<DigestAuth>,
    #[serde(default)]
    pub settings: Option<RequestSettings>,
}

#[derive(Default)]
pub struct RequestCancellationState {
    pending: Mutex<HashMap<String, oneshot::Sender<()>>>,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(default, rename_all = "camelCase")]
pub struct RequestSettings {
    pub http_version: HttpVersion,
    pub request_timeout_ms: u64,
    pub max_response_size_mb: u64,
    pub verify_ssl_certificate: bool,
    pub proxy_profiles: Vec<ProxyProfile>,
    pub active_proxy_id: Option<String>,
    pub certificate_profiles: Vec<CertificateProfile>,
    pub active_certificate_id: Option<String>,
}

impl Default for RequestSettings {
    fn default() -> Self {
        Self {
            http_version: HttpVersion::Http2,
            request_timeout_ms: 30_000,
            max_response_size_mb: 0,
            verify_ssl_certificate: true,
            proxy_profiles: Vec::new(),
            active_proxy_id: None,
            certificate_profiles: Vec::new(),
            active_certificate_id: None,
        }
    }
}

#[derive(Debug, Deserialize, Clone, Copy, PartialEq, Eq)]
pub enum HttpVersion {
    #[serde(rename = "1.1")]
    Http11,
    #[serde(rename = "2")]
    Http2,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProxyProfile {
    pub id: String,
    pub url: String,
    pub username: String,
    pub use_authentication: bool,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CertificateProfile {
    pub id: String,
    pub ca_certificate_paths: Vec<String>,
    pub client_certificate_path: String,
    pub client_private_key_path: String,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DigestAuth {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct HttpResponse {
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

fn add_certificates(
    builder: reqwest::ClientBuilder,
    settings: &RequestSettings,
) -> Result<reqwest::ClientBuilder, String> {
    let Some(profile_id) = settings.active_certificate_id.as_deref() else {
        return Ok(builder);
    };
    let profile = settings
        .certificate_profiles
        .iter()
        .find(|profile| profile.id == profile_id)
        .ok_or_else(|| "The selected certificate profile no longer exists.".to_string())?;
    let mut builder = builder;

    for path in &profile.ca_certificate_paths {
        let bytes = fs::read(path)
            .map_err(|error| format!("Unable to read CA certificate '{path}': {error}"))?;
        let is_pem = bytes
            .iter()
            .copied()
            .skip_while(u8::is_ascii_whitespace)
            .take(27)
            .eq(b"-----BEGIN CERTIFICATE-----".iter().copied());
        let certificates = if is_pem {
            reqwest::Certificate::from_pem_bundle(&bytes)
                .map_err(|error| format!("Invalid PEM CA certificate '{path}': {error}"))?
        } else {
            vec![reqwest::Certificate::from_der(&bytes)
                .map_err(|error| format!("Invalid DER CA certificate '{path}': {error}"))?]
        };
        if certificates.is_empty() {
            return Err(format!("No CA certificate was found in '{path}'."));
        }
        for certificate in certificates {
            builder = builder.add_root_certificate(certificate);
        }
    }

    let has_client_certificate = !profile.client_certificate_path.is_empty();
    let has_private_key = !profile.client_private_key_path.is_empty();
    if has_client_certificate != has_private_key {
        return Err("A client certificate and its private key must both be selected.".to_string());
    }
    if has_client_certificate {
        let certificate = fs::read(&profile.client_certificate_path).map_err(|error| {
            format!(
                "Unable to read client certificate '{}': {error}",
                profile.client_certificate_path
            )
        })?;
        let private_key = fs::read(&profile.client_private_key_path).map_err(|error| {
            format!(
                "Unable to read client private key '{}': {error}",
                profile.client_private_key_path
            )
        })?;
        let mut identity_pem = certificate;
        identity_pem.extend_from_slice(b"\n");
        identity_pem.extend_from_slice(&private_key);
        let identity = reqwest::Identity::from_pem(&identity_pem)
            .map_err(|error| format!("Invalid client certificate or private key: {error}"))?;
        builder = builder.identity(identity);
    }
    Ok(builder)
}

fn apply_proxy(
    builder: reqwest::ClientBuilder,
    settings: &RequestSettings,
) -> Result<reqwest::ClientBuilder, String> {
    let Some(profile_id) = settings.active_proxy_id.as_deref() else {
        return Ok(builder);
    };
    let profile = settings
        .proxy_profiles
        .iter()
        .find(|profile| profile.id == profile_id)
        .ok_or_else(|| "The selected proxy profile no longer exists.".to_string())?;

    let mut proxy_url = Url::parse(&profile.url)
        .map_err(|error| format!("Invalid proxy URL '{}': {error}", profile.url))?;
    let scheme = proxy_url.scheme();
    if !proxy_url.username().is_empty() || proxy_url.password().is_some() {
        return Err("Proxy credentials must not be included in the proxy URL.".to_string());
    }
    if !["http", "https", "socks5", "socks5h"].contains(&scheme) {
        return Err(format!("Unsupported proxy protocol '{scheme}'."));
    }

    if profile.use_authentication && profile.username.trim().is_empty() {
        return Err("The selected proxy requires a username.".to_string());
    }
    let mut proxy = reqwest::Proxy::all(proxy_url.as_str())
        .map_err(|error| format!("Invalid proxy configuration: {error}"))?;
    if profile.use_authentication {
        let entry = keyring::Entry::new(KEYRING_SERVICE, &profile.id)
            .map_err(|error| format!("Unable to access the system credential store: {error}"))?;
        let password = entry.get_password().map_err(|error| {
            format!(
                "Unable to retrieve the saved password for proxy profile '{}': {error}",
                profile.id
            )
        })?;
        if scheme.starts_with("socks5") {
            proxy_url
                .set_username(&profile.username)
                .map_err(|_| "Invalid proxy username.".to_string())?;
            proxy_url
                .set_password(Some(&password))
                .map_err(|_| "Invalid proxy password.".to_string())?;
            proxy = reqwest::Proxy::all(proxy_url.as_str())
                .map_err(|error| format!("Invalid authenticated proxy configuration: {error}"))?;
        } else {
            proxy = proxy.basic_auth(&profile.username, &password);
        }
    }

    Ok(builder.no_proxy().proxy(proxy))
}

fn is_binary_response(content_type: Option<&str>, bytes: &[u8]) -> bool {
    let mime = content_type
        .and_then(|value| value.split(';').next())
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_ascii_lowercase);

    if let Some(mime) = mime.as_deref() {
        if mime.starts_with("image/")
            || mime == "application/pdf"
            || mime == "application/octet-stream"
            || mime == "application/zip"
            || mime.starts_with("audio/")
            || mime.starts_with("video/")
            || mime.starts_with("font/")
        {
            return true;
        }

        if mime.starts_with("text/")
            || mime == "application/json"
            || mime.ends_with("+json")
            || mime == "application/xml"
            || mime.ends_with("+xml")
            || mime == "application/javascript"
            || mime == "application/x-javascript"
            || mime == "application/x-www-form-urlencoded"
            || mime == "application/graphql"
            || mime == "application/yaml"
            || mime == "application/x-yaml"
        {
            return std::str::from_utf8(bytes).is_err();
        }
    }

    std::str::from_utf8(bytes).is_err()
}

#[tauri::command]
pub fn set_proxy_secret(profile_id: String, password: String) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &profile_id)
        .map_err(|error| format!("Unable to access the system credential store: {error}"))?;
    if password.is_empty() {
        return delete_proxy_secret_entry(&entry);
    }
    entry
        .set_password(&password)
        .map_err(|error| format!("Unable to save proxy password securely: {error}"))
}

#[tauri::command]
pub fn delete_proxy_secret(profile_id: String) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &profile_id)
        .map_err(|error| format!("Unable to access the system credential store: {error}"))?;
    delete_proxy_secret_entry(&entry)
}

#[tauri::command]
pub fn get_secure_secret(secret_id: String) -> Result<Option<String>, String> {
    let entry = keyring::Entry::new(SECRET_KEYRING_SERVICE, &secret_id)
        .map_err(|error| format!("Unable to access the system credential store: {error}"))?;
    match entry.get_password() {
        Ok(secret) => Ok(Some(secret)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(format!("Unable to retrieve the saved secret: {error}")),
    }
}

#[tauri::command]
pub fn set_secure_secret(secret_id: String, secret: String) -> Result<(), String> {
    let entry = keyring::Entry::new(SECRET_KEYRING_SERVICE, &secret_id)
        .map_err(|error| format!("Unable to access the system credential store: {error}"))?;
    entry
        .set_password(&secret)
        .map_err(|error| format!("Unable to save the secret securely: {error}"))
}

#[tauri::command]
pub fn delete_secure_secret(secret_id: String) -> Result<(), String> {
    let entry = keyring::Entry::new(SECRET_KEYRING_SERVICE, &secret_id)
        .map_err(|error| format!("Unable to access the system credential store: {error}"))?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Unable to remove the saved secret: {error}")),
    }
}

fn delete_proxy_secret_entry(entry: &keyring::Entry) -> Result<(), String> {
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!(
            "Unable to remove the saved proxy password: {error}"
        )),
    }
}

#[tauri::command]
pub async fn send_request(
    state: State<'_, RequestCancellationState>,
    request_id: String,
    request: HttpRequest,
) -> Result<HttpResponse, String> {
    let (cancel_sender, mut cancel_receiver) = oneshot::channel();
    {
        let mut pending = state
            .pending
            .lock()
            .map_err(|_| "Unable to register the HTTP request for cancellation.".to_string())?;
        if pending.contains_key(&request_id) {
            return Err("An HTTP request with this identifier is already running.".to_string());
        }
        pending.insert(request_id.clone(), cancel_sender);
    }

    let result = tokio::select! {
        biased;
        _ = &mut cancel_receiver => Err("Request cancelled by user.".to_string()),
        response = perform_request(request) => response,
    };

    state
        .pending
        .lock()
        .map_err(|_| "Unable to clear the completed HTTP request.".to_string())?
        .remove(&request_id);
    result
}

#[tauri::command]
pub fn cancel_request(
    state: State<'_, RequestCancellationState>,
    request_id: String,
) -> Result<bool, String> {
    let sender = state
        .pending
        .lock()
        .map_err(|_| "Unable to find the HTTP request to cancel.".to_string())?
        .remove(&request_id);
    if let Some(sender) = sender {
        Ok(sender.send(()).is_ok())
    } else {
        Ok(false)
    }
}

async fn perform_request(request: HttpRequest) -> Result<HttpResponse, String> {
    let settings = request.settings.unwrap_or_default();
    let mut client_builder =
        reqwest::Client::builder().danger_accept_invalid_certs(!settings.verify_ssl_certificate);
    if settings.request_timeout_ms > 0 {
        client_builder = client_builder.timeout(Duration::from_millis(settings.request_timeout_ms));
    }
    if settings.http_version == HttpVersion::Http11 {
        client_builder = client_builder.http1_only();
    }
    client_builder = add_certificates(client_builder, &settings)?;
    client_builder = apply_proxy(client_builder, &settings)?;
    let client = client_builder
        .build()
        .map_err(|error| format!("Unable to configure the HTTP client: {error}"))?;
    let max_response_bytes = settings.max_response_size_mb.saturating_mul(1024 * 1024);
    let start_time = Instant::now();

    let method = request
        .method
        .parse::<reqwest::Method>()
        .map_err(|error| format!("Método inválido: {error}"))?;
    let body_bytes = request
        .body_base64
        .as_ref()
        .map(|encoded| {
            BASE64
                .decode(encoded)
                .map_err(|error| format!("Invalid encoded request body: {error}"))
        })
        .transpose()?;

    let build_request = |authorization: Option<&str>| {
        let mut builder: RequestBuilder = client.request(method.clone(), &request.url);
        for (key, value) in &request.headers {
            if ["connection", "content-length", "transfer-encoding"]
                .contains(&key.to_ascii_lowercase().as_str())
            {
                continue;
            }
            builder = builder.header(key, value);
        }
        if let Some(value) = authorization {
            builder = builder.header("Authorization", value);
        }
        if let Some(body_content) = &body_bytes {
            builder = builder.body(body_content.clone());
        } else if let Some(body_content) = &request.body {
            builder = builder.body(body_content.clone());
        }
        builder
    };

    let mut response = build_request(None)
        .send()
        .await
        .map_err(|error| error.to_string())?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        if let (Some(auth), Some(challenge)) = (
            request.auth.as_ref(),
            response.headers().get("www-authenticate"),
        ) {
            let challenge = challenge.to_str().map_err(|error| error.to_string())?;
            if let Some(authorization) = build_digest_authorization(
                challenge,
                &auth.username,
                &auth.password,
                method.as_str(),
                &request.url,
            ) {
                response = build_request(Some(&authorization))
                    .send()
                    .await
                    .map_err(|error| error.to_string())?;
            }
        }
    }
    let elapsed = start_time.elapsed().as_millis() as u64;

    let status = response.status().as_u16();
    let status_text = response
        .status()
        .canonical_reason()
        .unwrap_or("")
        .to_string();

    let mut res_headers = HashMap::new();
    for (key, value) in response.headers() {
        if let Ok(value) = value.to_str() {
            res_headers.insert(key.as_str().to_string(), value.to_string());
        }
    }
    let set_cookies = response
        .headers()
        .get_all(reqwest::header::SET_COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok().map(str::to_string))
        .collect();

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string);
    if max_response_bytes > 0 {
        if let Some(content_length) = response.content_length() {
            if content_length > max_response_bytes {
                return Err(format!(
                    "A resposta excede o limite configurado de {} MB.",
                    settings.max_response_size_mb
                ));
            }
        }
    }

    let mut body_bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|error| error.to_string())? {
        if max_response_bytes > 0
            && (body_bytes.len() as u64).saturating_add(chunk.len() as u64) > max_response_bytes
        {
            return Err(format!(
                "A resposta excede o limite configurado de {} MB.",
                settings.max_response_size_mb
            ));
        }
        body_bytes.extend_from_slice(&chunk);
    }
    let is_binary = is_binary_response(content_type.as_deref(), &body_bytes);
    let body = if is_binary {
        String::new()
    } else {
        String::from_utf8_lossy(&body_bytes).into_owned()
    };
    let body_base64 = is_binary.then(|| BASE64.encode(&body_bytes));
    let body_size = body_bytes.len();

    Ok(HttpResponse {
        status,
        status_text,
        elapsed_ms: elapsed,
        headers: res_headers,
        set_cookies,
        body,
        body_base64,
        is_binary,
        body_size,
    })
}

fn md5_hex(value: &str) -> String {
    let mut digest = Md5::new();
    digest.update(value.as_bytes());
    format!("{:x}", digest.finalize())
}

fn challenge_value(challenge: &str, key: &str) -> Option<String> {
    challenge
        .split_once(' ')
        .map(|(_, values)| values)
        .unwrap_or(challenge)
        .split(',')
        .find_map(|part| {
            let (name, value) = part.trim().split_once('=')?;
            name.trim()
                .eq_ignore_ascii_case(key)
                .then(|| value.trim().trim_matches('"').to_string())
        })
}

fn build_digest_authorization(
    challenge: &str,
    username: &str,
    password: &str,
    method: &str,
    url: &str,
) -> Option<String> {
    if !challenge.to_ascii_lowercase().starts_with("digest ") {
        return None;
    }

    let realm = challenge_value(challenge, "realm")?;
    let nonce = challenge_value(challenge, "nonce")?;
    let parsed_url = Url::parse(url).ok()?;
    let uri = format!(
        "{}{}",
        parsed_url.path(),
        parsed_url
            .query()
            .map(|query| format!("?{query}"))
            .unwrap_or_default()
    );
    let ha1 = md5_hex(&format!("{username}:{realm}:{password}"));
    let ha2 = md5_hex(&format!("{method}:{uri}"));
    let qop = challenge_value(challenge, "qop");

    if qop
        .as_deref()
        .map(|value| {
            value
                .split(',')
                .any(|item| item.trim().eq_ignore_ascii_case("auth"))
        })
        .unwrap_or(false)
    {
        let nc = "00000001";
        let cnonce = format!(
            "{:x}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .ok()?
                .as_nanos()
        );
        let response = md5_hex(&format!("{ha1}:{nonce}:{nc}:{cnonce}:auth:{ha2}"));
        return Some(format!(
            "Digest username=\"{username}\", realm=\"{realm}\", nonce=\"{nonce}\", uri=\"{uri}\", response=\"{response}\", qop=auth, nc={nc}, cnonce=\"{cnonce}\""
        ));
    }

    let response = md5_hex(&format!("{ha1}:{nonce}:{ha2}"));
    Some(format!(
        "Digest username=\"{username}\", realm=\"{realm}\", nonce=\"{nonce}\", uri=\"{uri}\", response=\"{response}\""
    ))
}

#[cfg(test)]
mod tests {
    use super::{is_binary_response, HttpVersion, RequestSettings};

    #[test]
    fn declared_binary_mime_stays_binary_for_utf8_bytes() {
        assert!(is_binary_response(
            Some("application/octet-stream"),
            b"valid utf8"
        ));
        assert!(is_binary_response(Some("image/png"), b"not a png"));
        assert!(is_binary_response(Some("application/pdf; qs=0.9"), b"%PDF"));
    }

    #[test]
    fn textual_mime_preserves_valid_utf8_as_text() {
        assert!(!is_binary_response(
            Some("application/json"),
            br#"{"ok":true}"#
        ));
        assert!(!is_binary_response(
            Some("text/html; charset=utf-8"),
            b"<p>hi</p>"
        ));
    }

    #[test]
    fn invalid_utf8_is_binary_without_a_textual_mime() {
        assert!(is_binary_response(
            Some("application/x-custom"),
            &[0xff, 0xfe]
        ));
        assert!(is_binary_response(None, &[0xff, 0xfe]));
    }

    #[test]
    fn deserializes_frontend_settings() {
        let settings: RequestSettings = serde_json::from_value(serde_json::json!({
            "httpVersion": "1.1",
            "requestTimeoutMs": 4500,
            "maxResponseSizeMb": 25,
            "verifySslCertificate": false,
            "proxyProfiles": [{
                "id": "proxy-1",
                "name": "Office",
                "url": "socks5h://proxy.example.com:1080",
                "username": "user",
                "useAuthentication": true,
                "hasSavedPassword": true
            }],
            "activeProxyId": null,
            "certificateProfiles": [{
                "id": "cert-1",
                "name": "Internal CA",
                "caCertificatePaths": ["/tmp/internal-ca.pem"],
                "clientCertificatePath": "",
                "clientPrivateKeyPath": ""
            }],
            "activeCertificateId": null
        }))
        .expect("frontend request settings should deserialize");

        assert_eq!(settings.http_version, HttpVersion::Http11);
        assert_eq!(settings.request_timeout_ms, 4500);
        assert_eq!(settings.max_response_size_mb, 25);
        assert!(!settings.verify_ssl_certificate);
        assert_eq!(settings.proxy_profiles[0].id, "proxy-1");
        assert_eq!(
            settings.proxy_profiles[0].url,
            "socks5h://proxy.example.com:1080"
        );
        assert_eq!(
            settings.certificate_profiles[0].ca_certificate_paths,
            vec!["/tmp/internal-ca.pem".to_string()]
        );
    }

    #[test]
    fn defaults_preserve_existing_transport_settings() {
        let settings = RequestSettings::default();
        assert_eq!(settings.http_version, HttpVersion::Http2);
        assert_eq!(settings.request_timeout_ms, 30_000);
        assert_eq!(settings.max_response_size_mb, 0);
        assert!(settings.verify_ssl_certificate);
        assert!(settings.proxy_profiles.is_empty());
        assert!(settings.certificate_profiles.is_empty());
    }
}

#[cfg(test)]
mod transport_tests {
    use super::{
        challenge_value, md5_hex, perform_request, DigestAuth, HttpRequest, HttpVersion,
        RequestSettings, BASE64,
    };
    use base64::Engine;
    use std::collections::HashMap;
    use std::io::{BufRead, BufReader, Read, Write};
    use std::net::{TcpListener, TcpStream};
    use std::sync::{Arc, Mutex};
    use std::thread;
    use std::time::Duration;

    #[derive(Clone, Debug)]
    struct Received {
        method: String,
        path: String,
        headers: HashMap<String, String>,
        body: Vec<u8>,
    }

    struct Reply {
        status: &'static str,
        headers: Vec<(String, String)>,
        body: Vec<u8>,
        delay: Duration,
    }

    impl Reply {
        fn new(status: &'static str, body: impl Into<Vec<u8>>) -> Self {
            Self {
                status,
                headers: Vec::new(),
                body: body.into(),
                delay: Duration::ZERO,
            }
        }

        fn header(mut self, name: &str, value: &str) -> Self {
            self.headers.push((name.to_string(), value.to_string()));
            self
        }
    }

    struct TestServer {
        url: String,
        received: Arc<Mutex<Vec<Received>>>,
    }

    fn read_request(stream: &mut TcpStream) -> Option<Received> {
        let mut reader = BufReader::new(stream.try_clone().ok()?);
        let mut line = String::new();
        reader.read_line(&mut line).ok()?;
        let mut parts = line.split_whitespace();
        let method = parts.next()?.to_string();
        let path = parts.next()?.to_string();
        let mut headers = HashMap::new();
        loop {
            let mut header = String::new();
            reader.read_line(&mut header).ok()?;
            let header = header.trim_end();
            if header.is_empty() {
                break;
            }
            if let Some((name, value)) = header.split_once(':') {
                headers.insert(name.trim().to_ascii_lowercase(), value.trim().to_string());
            }
        }
        let length = headers
            .get("content-length")
            .and_then(|value| value.parse::<usize>().ok())
            .unwrap_or(0);
        let mut body = vec![0; length];
        reader.read_exact(&mut body).ok()?;
        Some(Received {
            method,
            path,
            headers,
            body,
        })
    }

    fn serve(handler: impl Fn(&Received) -> Reply + Send + Sync + 'static) -> TestServer {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind local test server");
        let url = format!("http://{}", listener.local_addr().unwrap());
        let received = Arc::new(Mutex::new(Vec::new()));
        let log = received.clone();
        let handler = Arc::new(handler);
        thread::spawn(move || {
            for stream in listener.incoming() {
                let Ok(mut stream) = stream else { break };
                let log = log.clone();
                let handler = handler.clone();
                thread::spawn(move || {
                    let Some(request) = read_request(&mut stream) else {
                        return;
                    };
                    log.lock().unwrap().push(request.clone());
                    let reply = handler(&request);
                    thread::sleep(reply.delay);
                    let mut head = format!(
                        "HTTP/1.1 {}\r\nContent-Length: {}\r\nConnection: close\r\n",
                        reply.status,
                        reply.body.len()
                    );
                    for (name, value) in &reply.headers {
                        head.push_str(&format!("{name}: {value}\r\n"));
                    }
                    head.push_str("\r\n");
                    let _ = stream.write_all(head.as_bytes());
                    let _ = stream.write_all(&reply.body);
                    let _ = stream.flush();
                });
            }
        });
        TestServer { url, received }
    }

    fn request(url: String, method: &str) -> HttpRequest {
        HttpRequest {
            url,
            method: method.to_string(),
            headers: HashMap::new(),
            body: None,
            body_base64: None,
            auth: None,
            settings: Some(RequestSettings {
                http_version: HttpVersion::Http11,
                ..RequestSettings::default()
            }),
        }
    }

    #[tokio::test]
    async fn sends_method_headers_and_text_body() {
        let server = serve(|_| {
            Reply::new("201 Created", r#"{"ok":true}"#).header("Content-Type", "application/json")
        });
        let mut outgoing = request(format!("{}/echo?x=1", server.url), "POST");
        outgoing
            .headers
            .insert("X-Integration".to_string(), "carteiro".to_string());
        outgoing
            .headers
            .insert("Content-Length".to_string(), "999".to_string());
        outgoing.body = Some(r#"{"name":"test"}"#.to_string());

        let response = perform_request(outgoing).await.expect("request succeeds");
        let received = server.received.lock().unwrap()[0].clone();

        assert_eq!(response.status, 201);
        assert_eq!(response.status_text, "Created");
        assert_eq!(response.body, r#"{"ok":true}"#);
        assert!(!response.is_binary);
        assert_eq!(received.method, "POST");
        assert_eq!(received.path, "/echo?x=1");
        assert_eq!(received.headers["x-integration"], "carteiro");
        assert_eq!(received.headers["content-length"], "15");
        assert_eq!(received.body, br#"{"name":"test"}"#);
    }

    #[tokio::test]
    async fn sends_base64_body_bytes_and_returns_binary_responses() {
        let server = serve(|request| {
            Reply::new("200 OK", request.body.clone())
                .header("Content-Type", "application/octet-stream")
        });
        let mut outgoing = request(format!("{}/binary", server.url), "PUT");
        outgoing.body = Some("ignored".to_string());
        outgoing.body_base64 = Some(BASE64.encode([0_u8, 159, 146, 150, 255]));

        let response = perform_request(outgoing).await.expect("request succeeds");

        assert!(response.is_binary);
        assert_eq!(response.body, "");
        assert_eq!(response.body_size, 5);
        assert_eq!(
            response.body_base64.as_deref(),
            Some(BASE64.encode([0_u8, 159, 146, 150, 255]).as_str())
        );
        assert_eq!(
            server.received.lock().unwrap()[0].body,
            [0, 159, 146, 150, 255]
        );
    }

    #[tokio::test]
    async fn exposes_every_set_cookie_header() {
        let server = serve(|_| {
            Reply::new("200 OK", "cookies")
                .header("Set-Cookie", "session=abc; Path=/; HttpOnly")
                .header("Set-Cookie", "theme=dark; Max-Age=60")
        });

        let response = perform_request(request(format!("{}/cookies", server.url), "GET"))
            .await
            .expect("request succeeds");

        assert_eq!(
            response.set_cookies,
            vec![
                "session=abc; Path=/; HttpOnly".to_string(),
                "theme=dark; Max-Age=60".to_string()
            ]
        );
    }

    #[tokio::test]
    async fn retries_digest_challenges_with_valid_credentials() {
        let server = serve(|request| {
            let Some(authorization) = request.headers.get("authorization") else {
                return Reply::new("401 Unauthorized", "challenge").header(
                    "WWW-Authenticate",
                    r#"Digest realm="carteiro", nonce="abc123", qop="auth""#,
                );
            };
            let value = |key| challenge_value(authorization, key).unwrap_or_default();
            let ha1 = md5_hex("alice:carteiro:secret");
            let ha2 = md5_hex(&format!("{}:{}", request.method, value("uri")));
            let expected = md5_hex(&format!(
                "{ha1}:abc123:{}:{}:auth:{ha2}",
                value("nc"),
                value("cnonce")
            ));
            if value("response") == expected && value("uri") == "/digest?scope=all" {
                Reply::new("200 OK", "digest ok")
            } else {
                Reply::new("403 Forbidden", "bad digest")
            }
        });
        let mut outgoing = request(format!("{}/digest?scope=all", server.url), "GET");
        outgoing.auth = Some(DigestAuth {
            username: "alice".to_string(),
            password: "secret".to_string(),
        });

        let response = perform_request(outgoing).await.expect("request succeeds");

        assert_eq!(response.status, 200);
        assert_eq!(response.body, "digest ok");
        assert_eq!(server.received.lock().unwrap().len(), 2);
    }

    #[tokio::test]
    async fn keeps_401_without_digest_credentials() {
        let server = serve(|_| {
            Reply::new("401 Unauthorized", "denied")
                .header("WWW-Authenticate", r#"Digest realm="r", nonce="n""#)
        });

        let response = perform_request(request(format!("{}/digest", server.url), "GET"))
            .await
            .expect("request succeeds");

        assert_eq!(response.status, 401);
        assert_eq!(server.received.lock().unwrap().len(), 1);
    }

    #[tokio::test]
    async fn enforces_request_timeout() {
        let server = serve(|_| {
            let mut reply = Reply::new("200 OK", "late");
            reply.delay = Duration::from_secs(5);
            reply
        });
        let mut outgoing = request(format!("{}/slow", server.url), "GET");
        outgoing.settings.as_mut().unwrap().request_timeout_ms = 200;

        let started = std::time::Instant::now();
        perform_request(outgoing)
            .await
            .expect_err("request times out");

        assert!(started.elapsed() < Duration::from_secs(3));
    }

    #[tokio::test]
    async fn rejects_responses_over_the_size_limit() {
        let server = serve(|_| Reply::new("200 OK", vec![b'a'; 1024 * 1024 + 1]));
        let mut outgoing = request(format!("{}/large", server.url), "GET");
        outgoing.settings.as_mut().unwrap().max_response_size_mb = 1;

        let error = perform_request(outgoing)
            .await
            .expect_err("response is too large");

        assert!(error.contains("1 MB"), "{error}");
    }
}
