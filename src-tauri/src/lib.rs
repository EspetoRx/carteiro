use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use md5::{Digest, Md5};
use reqwest::RequestBuilder;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::Mutex;
use std::thread;
use std::time::Instant;
use sysinfo::{get_current_pid, System};
use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use tauri::menu::{
    MenuBuilder, MenuItem, MenuItemBuilder, MenuItemKind, PredefinedMenuItem, Submenu,
    SubmenuBuilder,
};
use tauri::ipc::Channel;
use tauri::{Emitter, Manager, State, Wry};

#[derive(Default)]
struct TerminalSessions {
    sessions: Mutex<HashMap<String, TerminalSession>>,
}

struct TerminalSession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn Child + Send + Sync>,
}

impl TerminalSessions {
    fn terminate_all(&self) {
        let Ok(mut sessions) = self.sessions.lock() else {
            eprintln!("Unable to lock terminal sessions during shutdown.");
            return;
        };
        for session in sessions.values_mut() {
            if let Err(error) = terminate_terminal_session(session) {
                eprintln!("Unable to stop a terminal session during shutdown: {error}");
            }
        }
        sessions.clear();
    }
}

#[derive(Serialize)]
struct TerminalOutput {
    data: Vec<u8>,
    exited: bool,
}

fn terminate_terminal_session(session: &mut TerminalSession) -> Result<(), String> {
    match session.child.try_wait() {
        Ok(Some(_)) => Ok(()),
        Ok(None) => session
            .child
            .kill()
            .map_err(|error| format!("Unable to stop terminal session: {error}")),
        Err(error) => Err(format!("Unable to check terminal session: {error}")),
    }
}

fn default_terminal_shell() -> Result<String, String> {
    #[cfg(windows)]
    let shell = std::env::var("COMSPEC").unwrap_or_else(|_| "cmd.exe".to_string());
    #[cfg(not(windows))]
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".to_string());

    if shell.trim().is_empty() {
        return Err("The configured shell path is empty.".to_string());
    }
    Ok(shell)
}

fn spawn_terminal_session(
    cols: u16,
    rows: u16,
) -> Result<(TerminalSession, Box<dyn Read + Send>), String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: rows.max(5),
            cols: cols.max(20),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|error| format!("Unable to open terminal: {error}"))?;
    let reader = pair
        .master
        .try_clone_reader()
        .map_err(|error| format!("Unable to read terminal output: {error}"))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|error| format!("Unable to write to terminal: {error}"))?;
    let shell = default_terminal_shell()?;
    let mut command = CommandBuilder::new(shell);
    #[cfg(not(windows))]
    command.arg("-i");
    let child = pair
        .slave
        .spawn_command(command)
        .map_err(|error| format!("Unable to start the configured shell: {error}"))?;
    drop(pair.slave);

    Ok((
        TerminalSession {
            master: pair.master,
            writer,
            child,
        },
        reader,
    ))
}

#[tauri::command]
fn start_terminal_session(
    state: State<'_, TerminalSessions>,
    session_id: String,
    cols: u16,
    rows: u16,
    on_output: Channel<TerminalOutput>,
) -> Result<(), String> {
    if session_id.trim().is_empty() {
        return Err("Terminal session id cannot be empty.".to_string());
    }

    let mut sessions = state
        .sessions
        .lock()
        .map_err(|_| "Terminal session state is unavailable.".to_string())?;
    if sessions.contains_key(&session_id) {
        return Err("Terminal session id is already in use.".to_string());
    }

    let (session, mut reader) = spawn_terminal_session(cols, rows)?;
    sessions.insert(session_id, session);
    drop(sessions);

    thread::spawn(move || {
        let mut buffer = [0_u8; 8192];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) => break,
                Ok(length) => {
                    if on_output
                        .send(TerminalOutput {
                            data: buffer[..length].to_vec(),
                            exited: false,
                        })
                        .is_err()
                    {
                        break;
                    }
                }
                Err(error) if error.kind() == std::io::ErrorKind::Interrupted => continue,
                Err(error) => {
                    eprintln!("Terminal output reader failed: {error}");
                    break;
                }
            }
        }
        let _ = on_output.send(TerminalOutput {
            data: Vec::new(),
            exited: true,
        });
    });

    Ok(())
}

#[tauri::command]
fn write_terminal_input(
    state: State<'_, TerminalSessions>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let mut sessions = state
        .sessions
        .lock()
        .map_err(|_| "Terminal session state is unavailable.".to_string())?;
    let session = sessions
        .get_mut(&session_id)
        .ok_or_else(|| "Terminal session was not found.".to_string())?;
    session
        .writer
        .write_all(data.as_bytes())
        .and_then(|()| session.writer.flush())
        .map_err(|error| format!("Unable to write to terminal: {error}"))
}

#[tauri::command]
fn resize_terminal_session(
    state: State<'_, TerminalSessions>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let sessions = state
        .sessions
        .lock()
        .map_err(|_| "Terminal session state is unavailable.".to_string())?;
    let session = sessions
        .get(&session_id)
        .ok_or_else(|| "Terminal session was not found.".to_string())?;
    session
        .master
        .resize(PtySize {
            rows: rows.max(5),
            cols: cols.max(20),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|error| format!("Unable to resize terminal: {error}"))
}

#[tauri::command]
fn close_terminal_session(
    state: State<'_, TerminalSessions>,
    session_id: String,
) -> Result<(), String> {
    let mut sessions = state
        .sessions
        .lock()
        .map_err(|_| "Terminal session state is unavailable.".to_string())?;
    let mut session = sessions
        .remove(&session_id)
        .ok_or_else(|| "Terminal session was not found.".to_string())?;
    terminate_terminal_session(&mut session)
}

#[cfg(all(test, unix))]
mod terminal_tests {
    use super::{spawn_terminal_session, terminate_terminal_session};
    use std::io::{Read, Write};

    #[test]
    fn interactive_shell_reads_commands_and_returns_output() {
        let (mut session, mut reader) =
            spawn_terminal_session(80, 24).expect("terminal shell should start");
        session
            .writer
            .write_all(b"printf 'carteiro-terminal-smoke\\n'\nexit\n")
            .expect("terminal should accept input");
        session
            .writer
            .flush()
            .expect("terminal input should flush");

        let mut output = Vec::new();
        let mut buffer = [0_u8; 1024];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) => break,
                Ok(length) => output.extend_from_slice(&buffer[..length]),
                Err(error) if error.kind() == std::io::ErrorKind::Interrupted => continue,
                Err(_) => break,
            }
        }

        let _ = session.child.wait();
        assert!(
            String::from_utf8_lossy(&output).contains("carteiro-terminal-smoke"),
            "shell output did not contain the test command result",
        );
    }

    #[test]
    fn closing_a_terminal_session_stops_its_shell() {
        let (mut session, _reader) =
            spawn_terminal_session(80, 24).expect("terminal shell should start");
        terminate_terminal_session(&mut session).expect("terminal shell should stop");
        session
            .child
            .wait()
            .expect("stopped terminal shell should be reaped");
    }
}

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
    pub set_cookies: Vec<String>,
    pub body: String,
    pub body_base64: Option<String>,
    pub is_binary: bool,
    pub body_size: usize,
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

#[cfg(test)]
mod response_body_tests {
    use super::is_binary_response;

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
    let body_bytes = response.bytes().await.map_err(|e| e.to_string())?;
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

struct EnvMenuState {
    export_menu: Submenu<Wry>,
    delete_menu: Submenu<Wry>,
    export_active: MenuItem<Wry>,
    delete_active: MenuItem<Wry>,
    add_variable: MenuItem<Wry>,
}

struct FlowMenuState {
    export_menu: Submenu<Wry>,
    delete_menu: Submenu<Wry>,
}

struct HistoryMenuState {
    clear: MenuItem<Wry>,
    delete_menu: Submenu<Wry>,
}

#[derive(Deserialize)]
pub struct EnvMenuEntry {
    pub id: String,
    pub name: String,
}

fn fill_env_submenu(
    app: &tauri::AppHandle,
    submenu: &Submenu<Wry>,
    prefix: &str,
    environments: &[EnvMenuEntry],
) -> tauri::Result<()> {
    for item in submenu.items()? {
        submenu.remove(&item)?;
    }
    for env in environments {
        let item =
            MenuItemBuilder::with_id(format!("{prefix}:{}", env.id), &env.name).build(app)?;
        submenu.append(&item)?;
    }
    submenu.set_enabled(!environments.is_empty())
}

#[tauri::command]
fn update_environment_menus(
    app: tauri::AppHandle,
    state: tauri::State<EnvMenuState>,
    environments: Vec<EnvMenuEntry>,
    has_active: bool,
) -> Result<(), String> {
    let map = |e: tauri::Error| e.to_string();
    fill_env_submenu(&app, &state.export_menu, "export-env", &environments).map_err(map)?;
    fill_env_submenu(&app, &state.delete_menu, "delete-env", &environments).map_err(map)?;
    state.export_active.set_enabled(has_active).map_err(map)?;
    state.delete_active.set_enabled(has_active).map_err(map)?;
    state
        .add_variable
        .set_enabled(!environments.is_empty())
        .map_err(map)?;
    Ok(())
}

#[tauri::command]
fn update_flow_menus(
    app: tauri::AppHandle,
    state: tauri::State<FlowMenuState>,
    flows: Vec<EnvMenuEntry>,
) -> Result<(), String> {
    let map = |e: tauri::Error| e.to_string();
    fill_env_submenu(&app, &state.export_menu, "export-flow", &flows).map_err(map)?;
    fill_env_submenu(&app, &state.delete_menu, "delete-flow", &flows).map_err(map)?;
    Ok(())
}

#[tauri::command]
fn update_history_menu(
    app: tauri::AppHandle,
    state: tauri::State<HistoryMenuState>,
    items: Vec<EnvMenuEntry>,
    total: usize,
) -> Result<(), String> {
    let map = |e: tauri::Error| e.to_string();
    let items: Vec<EnvMenuEntry> = items
        .into_iter()
        .map(|item| EnvMenuEntry {
            name: item.name.chars().take(60).collect(),
            ..item
        })
        .collect();
    fill_env_submenu(&app, &state.delete_menu, "delete-history", &items).map_err(map)?;
    state.clear.set_enabled(total > 0).map_err(map)?;
    Ok(())
}

fn apply_menu_labels(items: Vec<MenuItemKind<Wry>>, labels: &HashMap<String, String>) {
    for kind in items {
        match &kind {
            MenuItemKind::MenuItem(item) => {
                if let Some(text) = labels.get(item.id().as_ref()) {
                    let _ = item.set_text(text);
                }
            }
            MenuItemKind::Submenu(submenu) => {
                if let Some(text) = labels.get(submenu.id().as_ref()) {
                    let _ = submenu.set_text(text);
                }
                if let Ok(children) = submenu.items() {
                    apply_menu_labels(children, labels);
                }
            }
            _ => {}
        }
    }
}

// Troca o idioma dos itens fixos do menu nativo; itens dinâmicos já vêm com o nome do dado.
#[tauri::command]
fn set_native_menu_labels(app: tauri::AppHandle, labels: HashMap<String, String>) {
    if let Some(menu) = app.menu() {
        if let Ok(items) = menu.items() {
            apply_menu_labels(items, &labels);
        }
    }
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
    // Corrige o bug de tela preta em ambientes Linux (XFCE, GNOME com certas GPUs/drivers)
    #[cfg(target_os = "linux")]
    std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");

    tauri::Builder::default()
        .manage(TerminalSessions::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .on_window_event(|_window, _event| {
            if matches!(_event, tauri::WindowEvent::Destroyed) {
                if let Some(sessions) = _window.try_state::<TerminalSessions>() {
                    sessions.terminate_all();
                }
            }
            #[cfg(target_os = "linux")]
            if matches!(
                _event,
                tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Focused(true)
            ) {
                if let Err(error) = _window.set_decorations(false) {
                    eprintln!("Unable to disable Linux window decorations: {error}");
                }
            }
        })
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                window.set_decorations(false)?;
            }

            let new_request = MenuItemBuilder::with_id("new-request", "New Request")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let paste_request =
                MenuItemBuilder::with_id("paste-request", "Paste Request from Code...")
                    .accelerator("CmdOrCtrl+Shift+V")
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
            let cookie_manager =
                MenuItemBuilder::with_id("cookie-manager", "Cookie Manager...")
                    .accelerator("CmdOrCtrl+Shift+F3")
                    .build(app)?;

            let new_workspace = MenuItemBuilder::with_id("new-workspace", "New Workspace...")
                .accelerator("CmdOrCtrl+Shift+N")
                .build(app)?;
            // Novos itens adicionados:
            let import_workspace = MenuItemBuilder::with_id("import-workspace", "Import Workspace")
                .accelerator("CmdOrCtrl+Shift+I")
                .build(app)?;
            let next_workspace =
                MenuItemBuilder::with_id("next-workspace", "Next Workspace")
                    .accelerator("CmdOrCtrl+Shift+]")
                    .build(app)?;
            let previous_workspace =
                MenuItemBuilder::with_id("previous-workspace", "Previous Workspace")
                    .accelerator("CmdOrCtrl+Shift+[")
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
                MenuItemBuilder::with_id("about-carteiro", "About Carteiro")
                    .accelerator("CmdOrCtrl+Shift+F2")
                    .build(app)?;
            let file_separator = PredefinedMenuItem::separator(app)?;

            let file_menu = SubmenuBuilder::with_id(app, "menu-file", "Requests")
                .items(&[
                    &new_request,
                    &paste_request,
                    &close_request,
                    &close_all,
                    &file_separator,
                    &open_request,
                    &save_request,
                    &save_multiple_requests,
                    &save_to_collection,
                    &PredefinedMenuItem::separator(app)?,
                    &cookie_manager,
                    &about_carteiro,
                ])
                .build()?;

            let workspace_menu = SubmenuBuilder::with_id(app, "menu-workspace", "Workspace")
                .items(&[
                    &new_workspace,
                    &import_workspace,
                    &next_workspace,
                    &previous_workspace,
                    &PredefinedMenuItem::separator(app)?,
                    &export_workspace,
                    &PredefinedMenuItem::separator(app)?,
                    &delete_workspace,
                ])
                .build()?;

            let env_add_variable = MenuItemBuilder::with_id("add-variable", "Add Variable...")
                .accelerator("CmdOrCtrl+Alt+V")
                .build(app)?;
            let env_export_active =
                MenuItemBuilder::with_id("export-active-environment", "Export Active Environment")
                    .accelerator("CmdOrCtrl+Alt+E")
                    .build(app)?;
            let env_delete_active =
                MenuItemBuilder::with_id("delete-active-environment", "Delete Active Environment")
                    .accelerator("CmdOrCtrl+Alt+Backspace")
                    .build(app)?;
            let env_export_menu =
                SubmenuBuilder::with_id(app, "export-environment-menu", "Export Environment")
                    .build()?;
            let env_delete_menu =
                SubmenuBuilder::with_id(app, "delete-environment-menu", "Delete Environment")
                    .build()?;

            let environment_menu =
                SubmenuBuilder::with_id(app, "menu-environments", "Environments")
                    .items(&[
                        &MenuItemBuilder::with_id("new-environment", "New Environment...")
                            .accelerator("CmdOrCtrl+Alt+N")
                            .build(app)?,
                        &env_add_variable,
                        &PredefinedMenuItem::separator(app)?,
                        &MenuItemBuilder::with_id("next-environment", "Next Environment")
                            .accelerator("CmdOrCtrl+Alt+]")
                            .build(app)?,
                        &MenuItemBuilder::with_id("previous-environment", "Previous Environment")
                            .accelerator("CmdOrCtrl+Alt+[")
                            .build(app)?,
                        &PredefinedMenuItem::separator(app)?,
                        &MenuItemBuilder::with_id("import-environment", "Import Environment...")
                            .accelerator("CmdOrCtrl+Alt+I")
                            .build(app)?,
                        &env_export_active,
                        &env_export_menu,
                        &PredefinedMenuItem::separator(app)?,
                        &env_delete_active,
                        &env_delete_menu,
                    ])
                    .build()?;

            app.manage(EnvMenuState {
                export_menu: env_export_menu,
                delete_menu: env_delete_menu,
                export_active: env_export_active,
                delete_active: env_delete_active,
                add_variable: env_add_variable,
            });

            let flow_export_menu =
                SubmenuBuilder::with_id(app, "export-flow-menu", "Export Flow").build()?;
            let flow_delete_menu =
                SubmenuBuilder::with_id(app, "delete-flow-menu", "Delete Flow").build()?;
            let flow_menu = SubmenuBuilder::with_id(app, "menu-flows", "Flows")
                .items(&[
                    &MenuItemBuilder::with_id("new-flow", "New Flow")
                        .accelerator("CmdOrCtrl+Alt+F")
                        .build(app)?,
                    &MenuItemBuilder::with_id("import-flow", "Import Flow...")
                        .accelerator("CmdOrCtrl+Alt+Shift+I")
                        .build(app)?,
                    &PredefinedMenuItem::separator(app)?,
                    &flow_export_menu,
                    &flow_delete_menu,
                ])
                .build()?;
            app.manage(FlowMenuState {
                export_menu: flow_export_menu,
                delete_menu: flow_delete_menu,
            });

            let history_clear = MenuItemBuilder::with_id("clear-history", "Clear History")
                .accelerator("CmdOrCtrl+Alt+Shift+H")
                .build(app)?;
            let history_delete_menu =
                SubmenuBuilder::with_id(app, "delete-history-menu", "Delete Entry").build()?;
            let history_menu = SubmenuBuilder::with_id(app, "menu-history", "History")
                .items(&[
                    &history_clear,
                    &PredefinedMenuItem::separator(app)?,
                    &history_delete_menu,
                ])
                .build()?;
            app.manage(HistoryMenuState {
                clear: history_clear,
                delete_menu: history_delete_menu,
            });

            let edit_menu = SubmenuBuilder::with_id(app, "menu-edit", "Edit")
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
            let view_menu = SubmenuBuilder::with_id(app, "menu-view", "View")
                .items(&[
                    &PredefinedMenuItem::fullscreen(app, None)?,
                    &MenuItemBuilder::with_id("view-terminal", "Terminal").build(app)?,
                    &SubmenuBuilder::with_id(app, "menu-appearance", "Appearance")
                        .items(&[
                            &MenuItemBuilder::with_id("theme-dark", "Dark Mode default")
                                .build(app)?,
                            &MenuItemBuilder::with_id("theme-light", "Light Mode default")
                                .build(app)?,
                            &MenuItemBuilder::with_id("theme-system", "Automatic").build(app)?,
                        ])
                        .build()?,
                    &SubmenuBuilder::with_id(app, "menu-language", "Language")
                        .items(&[
                            &MenuItemBuilder::with_id("lang-en", "🇺🇸 English").build(app)?,
                            &MenuItemBuilder::with_id("lang-pt-BR", "🇧🇷 Português (Brasil)")
                                .build(app)?,
                            &MenuItemBuilder::with_id("lang-es", "🇪🇸 Español").build(app)?,
                            &MenuItemBuilder::with_id("lang-fr", "🇫🇷 Français").build(app)?,
                            &MenuItemBuilder::with_id("lang-zh-CN", "🇨🇳 简体中文").build(app)?,
                            &MenuItemBuilder::with_id("lang-ja", "🇯🇵 日本語").build(app)?,
                        ])
                        .build()?,
                ])
                .build()?;
            let documentation =
                MenuItemBuilder::with_id("open-documentation", "Documentation")
                    .accelerator("CmdOrCtrl+Shift+F1")
                    .build(app)?;
            let window_menu = SubmenuBuilder::with_id(app, "menu-window", "Window")
                .items(&[
                    &documentation,
                    &PredefinedMenuItem::separator(app)?,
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
                &environment_menu,
                &flow_menu,
                &history_menu,
                &edit_menu,
                &view_menu,
                &window_menu,
            ]);
            #[cfg(not(target_os = "macos"))]
            let menu_builder = menu_builder.items(&[
                &file_menu,
                &workspace_menu,
                &environment_menu,
                &flow_menu,
                &history_menu,
                &edit_menu,
                &view_menu,
                &window_menu,
            ]);
            let menu = menu_builder.build()?;

            #[cfg(target_os = "linux")]
            drop(menu);

            #[cfg(not(target_os = "linux"))]
            app.set_menu(menu)?;

            app.on_menu_event(|app, event| {
                let id = event.id().as_ref();
                for (prefix, action) in [
                    ("export-env:", "export-environment"),
                    ("delete-env:", "delete-environment"),
                    ("export-flow:", "export-flow"),
                    ("delete-flow:", "delete-flow"),
                    ("delete-history:", "delete-history"),
                ] {
                    if let Some(env_id) = id.strip_prefix(prefix) {
                        let _ = app.emit("native-menu", format!("native-menu:{action}:{env_id}"));
                        return;
                    }
                }

                let event_name = match id {
                    "new-request" => "native-menu:new-request",
                    "paste-request" => "native-menu:paste-request",
                    "close-request" => "native-menu:close-request",
                    "close-all-requests" => "native-menu:close-all-requests",
                    "open-request" => "native-menu:open-request",
                    "save-request" => "native-menu:save-request",
                    "save-multiple-requests" => "native-menu:save-multiple-requests",
                    "save-to-collection" => "native-menu:save-to-collection",
                    "cookie-manager" => "native-menu:cookie-manager",
                    "open-documentation" => "native-menu:open-documentation",
                    "new-workspace" => "native-menu:new-workspace",
                    "import-workspace" => "native-menu:import-workspace", // Novo
                    "next-workspace" => "native-menu:next-workspace",
                    "previous-workspace" => "native-menu:previous-workspace",
                    "export-workspace" => "native-menu:export-workspace", // Novo
                    "delete-workspace" => "native-menu:delete-workspace",
                    "about-carteiro" => "native-menu:about-carteiro",
                    "new-flow" => "native-menu:new-flow",
                    "import-flow" => "native-menu:import-flow",
                    "clear-history" => "native-menu:clear-history",
                    "new-environment" => "native-menu:new-environment",
                    "add-variable" => "native-menu:add-variable",
                    "import-environment" => "native-menu:import-environment",
                    "export-active-environment" => "native-menu:export-active-environment",
                    "next-environment" => "native-menu:next-environment",
                    "previous-environment" => "native-menu:previous-environment",
                    "delete-active-environment" => "native-menu:delete-active-environment",
                    "theme-dark" => "native-menu:theme-dark",
                    "theme-light" => "native-menu:theme-light",
                    "theme-system" => "native-menu:theme-system",
                    "view-terminal" => "native-menu:toggle-terminal",
                    "lang-en" => "native-menu:language-en",
                    "lang-pt-BR" => "native-menu:language-pt-BR",
                    "lang-es" => "native-menu:language-es",
                    "lang-fr" => "native-menu:language-fr",
                    "lang-zh-CN" => "native-menu:language-zh-CN",
                    "lang-ja" => "native-menu:language-ja",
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
            start_terminal_session,
            write_terminal_input,
            resize_terminal_session,
            close_terminal_session,
            get_memory_usage,
            get_cpu_usage,
            open_services_settings,
            hide_application,
            hide_other_applications,
            quit_application,
            update_delete_workspace_menu,
            update_environment_menus,
            update_flow_menus,
            update_history_menu,
            set_native_menu_labels
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
