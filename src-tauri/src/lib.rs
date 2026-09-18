use md5::{Digest, Md5};
use reqwest::RequestBuilder;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Instant;
use sysinfo::{get_current_pid, System};
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Manager};

#[derive(Debug, Deserialize)]
pub struct HttpRequest {
    pub url: String,
    pub method: String,
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
    pub auth: Option<DigestAuth>,
}

#[derive(Debug, Deserialize, Clone)]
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
    pub body: String,
}

#[tauri::command]
fn get_memory_usage() -> Result<u64, String> {
    let pid = get_current_pid().map_err(|error| error.to_string())?;
    let mut system = System::new();
    system.refresh_processes(sysinfo::ProcessesToUpdate::Some(&[pid]), true);

    system
        .process(pid)
        .map(|process| process.memory())
        .ok_or_else(|| "Process memory information unavailable".to_string())
}

#[tauri::command]
fn get_cpu_usage() -> Result<f32, String> {
    let pid = get_current_pid().map_err(|error| error.to_string())?;
    let mut system = System::new();
    system.refresh_processes(sysinfo::ProcessesToUpdate::Some(&[pid]), true);

    system
        .process(pid)
        .map(|process| process.cpu_usage())
        .ok_or_else(|| "Process CPU information unavailable".to_string())
}

#[tauri::command]
fn open_services_settings() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("x-apple.systempreferences:com.apple.Keyboard-Settings.extension")
            .spawn()
            .map(|_| ())
            .map_err(|error| error.to_string())
    }

    #[cfg(not(target_os = "macos"))]
    {
        Err("Services settings are only available on macOS.".to_string())
    }
}

#[tauri::command]
fn hide_application() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let carteiro_pid = std::process::id();
        let script = format!(
            r#"ObjC.import('AppKit');
const carteiroPid = {carteiro_pid};
const applications = $.NSWorkspace.sharedWorkspace.runningApplications;
for (let index = 0; index < applications.count; index += 1) {{
  const application = applications.objectAtIndex(index);
  if (application.processIdentifier === carteiroPid) {{
    application.hide();
    break;
  }}
}}"#,
        );

        let status = std::process::Command::new("osascript")
            .args(["-l", "JavaScript", "-e", &script])
            .status()
            .map_err(|error| error.to_string())?;

        if status.success() {
            Ok(())
        } else {
            Err("macOS could not hide Carteiro.".to_string())
        }
    }

    #[cfg(not(target_os = "macos"))]
    {
        Err("Hide Carteiro is only available on macOS.".to_string())
    }
}

#[tauri::command]
fn hide_other_applications() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let carteiro_pid = std::process::id();
        let script = format!(
            r#"ObjC.import('AppKit');
const carteiroPid = {carteiro_pid};
const applications = $.NSWorkspace.sharedWorkspace.runningApplications;
for (let index = 0; index < applications.count; index += 1) {{
  const application = applications.objectAtIndex(index);
  if (application.processIdentifier !== carteiroPid && !application.hidden) {{
    application.hide();
  }}
}}"#,
        );

        let status = std::process::Command::new("osascript")
            .args(["-l", "JavaScript", "-e", &script])
            .status()
            .map_err(|error| error.to_string())?;

        if status.success() {
            Ok(())
        } else {
            Err("macOS could not hide the other applications.".to_string())
        }
    }

    #[cfg(not(target_os = "macos"))]
    {
        Err("Hide Others is only available on macOS.".to_string())
    }
}

#[tauri::command]
fn quit_application(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
async fn send_request(request: HttpRequest) -> Result<HttpResponse, String> {
    let client = reqwest::Client::new();
    let start_time = Instant::now();

    let method = request
        .method
        .parse::<reqwest::Method>()
        .map_err(|e| format!("Método inválido: {}", e))?;

    let build_request = |authorization: Option<&str>| {
        let mut builder: RequestBuilder = client.request(method.clone(), &request.url);
        for (key, value) in &request.headers {
            builder = builder.header(key, value);
        }
        if let Some(value) = authorization {
            builder = builder.header("Authorization", value);
        }
        if let Some(body_content) = &request.body {
            builder = builder.body(body_content.clone());
        }
        builder
    };

    let mut response = build_request(None)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        if let (Some(auth), Some(challenge)) = (
            request.auth.as_ref(),
            response.headers().get("www-authenticate"),
        ) {
            let challenge = challenge.to_str().map_err(|e| e.to_string())?;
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
                    .map_err(|e| e.to_string())?;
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

#[tauri::command]
fn update_delete_workspace_menu(app: tauri::AppHandle, enabled: bool) {
    // No macOS, a forma mais garantida de atualizar o estado do menu nativo global
    // é acessar o menu da aplicação e atualizar a propriedade do item.
    if let Some(menu) = app.menu() {
        if let Some(item) = menu.get("delete-workspace") {
            if let Some(menu_item) = item.as_menuitem() {
                let _ = menu_item.set_enabled(enabled);
            }
        }
    }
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
    let parsed_url = reqwest::Url::parse(url).ok()?;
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let new_request = MenuItemBuilder::with_id("new-request", "New Request")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let close_request = MenuItemBuilder::with_id("close-request", "Close Request")
                .accelerator("CmdOrCtrl+W")
                .build(app)?;
            let close_all =
                MenuItemBuilder::with_id("close-all-requests", "Close All Other Requests")
                    .build(app)?;
            let open_request = MenuItemBuilder::with_id("open-request", "Open Request(s)...")
                .accelerator("CmdOrCtrl+O")
                .build(app)?;
            let save_request = MenuItemBuilder::with_id("save-request", "Save Request")
                .accelerator("CmdOrCtrl+S")
                .build(app)?;
            let save_multiple_requests = MenuItemBuilder::with_id(
                "save-multiple-requests",
                "Save Multiple Requests to Folder...",
            )
            .accelerator("CmdOrCtrl+Shift+S")
            .build(app)?;
            let save_to_collection =
                MenuItemBuilder::with_id("save-to-collection", "Save to Collection")
                    .accelerator("CmdOrCtrl+Alt+S")
                    .build(app)?;

            let new_workspace = MenuItemBuilder::with_id("new-workspace", "New Workspace...")
                .accelerator("CmdOrCtrl+Shift+N")
                .build(app)?;
            // Novos itens adicionados:
            let import_workspace = MenuItemBuilder::with_id("import-workspace", "Import Workspace")
                .accelerator("CmdOrCtrl+Shift+I")
                .build(app)?;
            let export_workspace =
                MenuItemBuilder::with_id("export-workspace", "Export Active Workspace")
                    .accelerator("CmdOrCtrl+Shift+E")
                    .build(app)?;
            let delete_workspace =
                MenuItemBuilder::with_id("delete-workspace", "Delete Active Workspace")
                    .accelerator("CmdOrCtrl+Shift+D")
                    .build(app)?;

            let about_carteiro =
                MenuItemBuilder::with_id("about-carteiro", "About Carteiro").build(app)?;
            let file_separator = PredefinedMenuItem::separator(app)?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .items(&[
                    &new_request,
                    &close_request,
                    &close_all,
                    &file_separator,
                    &open_request,
                    &save_request,
                    &save_multiple_requests,
                    &save_to_collection,
                ])
                .build()?;

            let workspace_menu = SubmenuBuilder::new(app, "Workspace")
                .items(&[
                    &new_workspace,
                    &import_workspace,
                    &export_workspace,
                    &PredefinedMenuItem::separator(app)?,
                    &delete_workspace,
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
                    &about_carteiro,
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
                &workspace_menu,
                &edit_menu,
                &view_menu,
                &window_menu,
            ]);
            #[cfg(not(target_os = "macos"))]
            let menu_builder = menu_builder.items(&[
                &file_menu,
                &workspace_menu,
                &edit_menu,
                &view_menu,
                &window_menu,
            ]);
            let menu = menu_builder.build()?;

            app.set_menu(menu)?;
            app.on_menu_event(|app, event| {
                let event_name = match event.id().as_ref() {
                    "new-request" => "native-menu:new-request",
                    "close-request" => "native-menu:close-request",
                    "close-all-requests" => "native-menu:close-all-requests",
                    "open-request" => "native-menu:open-request",
                    "save-request" => "native-menu:save-request",
                    "save-multiple-requests" => "native-menu:save-multiple-requests",
                    "save-to-collection" => "native-menu:save-to-collection",
                    "new-workspace" => "native-menu:new-workspace",
                    "import-workspace" => "native-menu:import-workspace", // Novo
                    "export-workspace" => "native-menu:export-workspace", // Novo
                    "delete-workspace" => "native-menu:delete-workspace",
                    "about-carteiro" => "native-menu:about-carteiro",
                    "theme-dark" => "native-menu:theme-dark",
                    "theme-light" => "native-menu:theme-light",
                    "theme-system" => "native-menu:theme-system",
                    _ => return,
                };

                if event_name == "native-menu:about-carteiro" {
                    if let Some(main_window) = app.get_webview_window("main") {
                        let _ = main_window.emit("native-menu", event_name);
                    }
                } else {
                    let _ = app.emit("native-menu", event_name);
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            send_request,
            get_memory_usage,
            get_cpu_usage,
            open_services_settings,
            hide_application,
            hide_other_applications,
            quit_application,
            update_delete_workspace_menu
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
