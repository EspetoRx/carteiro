use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Instant;

#[derive(Debug, Deserialize)]
pub struct HttpRequest {
    pub url: String,
    pub method: String,
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct HttpResponse {
    pub status: u16,
    pub status_text: String,
    pub elapsed_ms: u64,
    pub headers: HashMap<String, String>,
    pub body: String,
}

// Comando original do template (pode manter ou remover se quiser)
/* #[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
} */

// Novo comando para o Carteiro
#[tauri::command]
async fn send_request(request: HttpRequest) -> Result<HttpResponse, String> {
    let client = reqwest::Client::new();
    let start_time = Instant::now();

    // Converte o método enviado pela UI para o tipo reqwest::Method
    let method = request
        .method
        .parse::<reqwest::Method>()
        .map_err(|e| format!("Método inválido: {}", e))?;

    // Prepara a requisição
    let mut builder = client.request(method, &request.url);

    // Adiciona os cabeçalhos
    for (key, value) in request.headers {
        builder = builder.header(key, value);
    }

    // Adiciona o corpo (se fornecido)
    if let Some(body_content) = request.body {
        builder = builder.body(body_content);
    }

    // Dispara a requisição
    let response = builder.send().await.map_err(|e| e.to_string())?;
    let elapsed = start_time.elapsed().as_millis() as u64;

    let status = response.status().as_u16();
    let status_text = response
        .status()
        .canonical_reason()
        .unwrap_or("")
        .to_string();

    // Mapeia os cabeçalhos da resposta
    let mut res_headers = HashMap::new();
    for (k, v) in response.headers() {
        if let Ok(val) = v.to_str() {
            res_headers.insert(k.as_str().to_string(), val.to_string());
        }
    }

    let body = response.text().await.map_err(|e| e.to_string())?;

    Ok(HttpResponse {
        status,
        status_text,
        elapsed_ms: elapsed,
        headers: res_headers,
        body,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init()) // Registra o diálogo nativo
        .plugin(tauri_plugin_fs::init())     // Registra o sistema de arquivos
        .invoke_handler(tauri::generate_handler![send_request])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}