use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Instant;
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::Emitter;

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
        .setup(|app| {
            let new_request = MenuItemBuilder::with_id("new-request", "New Request")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let close_request = MenuItemBuilder::with_id("close-request", "Close Request")
                .accelerator("CmdOrCtrl+W")
                .build(app)?;
            let close_all = MenuItemBuilder::with_id(
                "close-all-requests",
                "Close All Other Requests",
            )
            .build(app)?;
            let open_request = MenuItemBuilder::with_id("open-request", "Open Request...")
                .accelerator("CmdOrCtrl+O")
                .build(app)?;
            let save_request = MenuItemBuilder::with_id("save-request", "Save Request")
                .accelerator("CmdOrCtrl+S")
                .build(app)?;
            let save_to_collection =
                MenuItemBuilder::with_id("save-to-collection", "Save to Collection").build(app)?;
            let file_separator = PredefinedMenuItem::separator(app)?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .items(&[
                    &new_request,
                    &close_request,
                    &close_all,
                    &file_separator,
                    &open_request,
                    &save_request,
                    &save_to_collection,
                ])
                .build()?;
            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .items(&[
                    &PredefinedMenuItem::undo(app, None)?,
                    &PredefinedMenuItem::redo(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::cut(app, None)?,
                    &PredefinedMenuItem::copy(app, None)?,
                    &PredefinedMenuItem::paste(app, None)?,
                    &PredefinedMenuItem::select_all(app, None)?,
                ])
                .build()?;
            let view_menu = SubmenuBuilder::new(app, "View")
                .items(&[
                    &PredefinedMenuItem::fullscreen(app, None)?,
                    &SubmenuBuilder::new(app, "Appearance")
                        .items(&[
                            &MenuItemBuilder::with_id("theme-dark", "Dark Mode").build(app)?,
                            &MenuItemBuilder::with_id("theme-light", "White Mode").build(app)?,
                            &MenuItemBuilder::with_id("theme-system", "Automatic").build(app)?,
                        ])
                        .build()?,
                ])
                .build()?;
            let window_menu = SubmenuBuilder::new(app, "Window")
                .items(&[
                    &PredefinedMenuItem::minimize(app, None)?,
                    &PredefinedMenuItem::close_window(app, None)?,
                ])
                .build()?;

            #[cfg(target_os = "macos")]
            let app_menu = SubmenuBuilder::new(app, "Carteiro")
                .items(&[
                    &PredefinedMenuItem::about(app, Some("About Carteiro"), None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::services(app, None)?,
                    &PredefinedMenuItem::hide(app, None)?,
                    &PredefinedMenuItem::hide_others(app, None)?,
                    &PredefinedMenuItem::show_all(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::quit(app, None)?,
                ])
                .build()?;

            let menu_builder = MenuBuilder::new(app);
            #[cfg(target_os = "macos")]
            let menu_builder = menu_builder.items(&[
                &app_menu,
                &file_menu,
                &edit_menu,
                &view_menu,
                &window_menu,
            ]);
            #[cfg(not(target_os = "macos"))]
            let menu_builder =
                menu_builder.items(&[&file_menu, &edit_menu, &view_menu, &window_menu]);
            let menu = menu_builder.build()?;

            app.set_menu(menu)?;
            app.on_menu_event(|app, event| {
                let event_name = match event.id().as_ref() {
                    "new-request" => "native-menu:new-request",
                    "close-request" => "native-menu:close-request",
                    "close-all-requests" => "native-menu:close-all-requests",
                    "open-request" => "native-menu:open-request",
                    "save-request" => "native-menu:save-request",
                    "save-to-collection" => "native-menu:save-to-collection",
                    "theme-dark" => "native-menu:theme-dark",
                    "theme-light" => "native-menu:theme-light",
                    "theme-system" => "native-menu:theme-system",
                    _ => return,
                };

                let _ = app.emit("native-menu", event_name);
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![send_request])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}