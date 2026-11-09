use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::Mutex;
use std::thread;
use sysinfo::{get_current_pid, System};
use tauri::ipc::Channel;
use tauri::menu::{
    MenuBuilder, MenuItem, MenuItemBuilder, MenuItemKind, PredefinedMenuItem, Submenu,
    SubmenuBuilder,
};
use tauri::{Emitter, Manager, State, Wry};

mod grpc_client;
mod http_client;
mod git_clone_validation;
use grpc_client::send_grpc_request;
use http_client::{
    cancel_request, delete_proxy_secret, delete_secure_secret, get_secure_secret,
    send_request, set_proxy_secret, set_secure_secret,
    RequestCancellationState,
};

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

#[tauri::command]
async fn resize_main_window(
    window: tauri::WebviewWindow,
    width: f64,
    height: f64,
) -> Result<(), String> {
    if !width.is_finite()
        || !height.is_finite()
        || !(320.0..=10000.0).contains(&width)
        || !(480.0..=10000.0).contains(&height)
    {
        return Err("Requested desktop window size is outside the allowed range.".into());
    }

    let monitor = window
        .current_monitor()
        .map_err(|error| format!("Unable to detect the current monitor: {error}"))?
        .or(
            window
                .primary_monitor()
                .map_err(|error| format!("Unable to detect the primary monitor: {error}"))?,
        )
        .ok_or_else(|| "Unable to find a monitor for the desktop window.".to_string())?;

    window
        .set_min_size(Some(tauri::LogicalSize::new(320.0, 480.0)))
        .map_err(|error| format!("Unable to set the desktop window minimum size: {error}"))?;
    window
        .set_size(tauri::LogicalSize::new(width, height))
        .map_err(|error| format!("Unable to resize the desktop window: {error}"))?;

    let scale_factor = window
        .scale_factor()
        .map_err(|error| format!("Unable to read the desktop window scale factor: {error}"))?;
    let expected_width = (width * scale_factor).round() as u32;
    let expected_height = (height * scale_factor).round() as u32;
    let mut resized = false;
    for _ in 0..40 {
        let actual = window
            .inner_size()
            .map_err(|error| format!("Unable to read the resized desktop window size: {error}"))?;
        if actual.width.abs_diff(expected_width) <= 2
            && actual.height.abs_diff(expected_height) <= 2
        {
            resized = true;
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
    }

    if !resized {
        let actual = window
            .inner_size()
            .map_err(|error| format!("Unable to verify the desktop window size: {error}"))?;
        return Err(format!(
            "Desktop window resize timed out: requested {width}x{height}, actual {}x{} physical pixels.",
            actual.width, actual.height
        ));
    }

    let resized_window = window
        .outer_size()
        .map_err(|error| format!("Unable to read the resized desktop window bounds: {error}"))?;
    let monitor_position = monitor.position();
    let monitor_size = monitor.size();
    let centered_x = monitor_position.x
        + (monitor_size.width as i32 - resized_window.width as i32) / 2;
    let centered_y = monitor_position.y
        + (monitor_size.height as i32 - resized_window.height as i32) / 2;
    window
        .set_position(tauri::PhysicalPosition::new(centered_x, centered_y))
        .map_err(|error| format!("Unable to center the desktop window on its monitor: {error}"))?;

    let mut centered = false;
    for _ in 0..20 {
        let position = window
            .outer_position()
            .map_err(|error| format!("Unable to verify the desktop window position: {error}"))?;
        if position.x.abs_diff(centered_x) <= 1 && position.y.abs_diff(centered_y) <= 1 {
            centered = true;
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
    }
    if !centered {
        let position = window
            .outer_position()
            .map_err(|error| format!("Unable to verify the desktop window position: {error}"))?;
        return Err(format!(
            "Desktop window centering timed out: requested position {centered_x},{centered_y}, actual {},{}.",
            position.x, position.y
        ));
    }

    Ok(())
}

#[tauri::command]
fn show_main_window(window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let monitor = window
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| window.primary_monitor().ok().flatten());
        if let Some(monitor) = monitor {
            if let Ok(size) = window.outer_size() {
                let monitor_position = monitor.position();
                let monitor_size = monitor.size();
                let centered_x =
                    monitor_position.x + (monitor_size.width as i32 - size.width as i32) / 2;
                let centered_y =
                    monitor_position.y + (monitor_size.height as i32 - size.height as i32) / 2;
                if let Err(error) =
                    window.set_position(tauri::PhysicalPosition::new(centered_x, centered_y))
                {
                    eprintln!("Unable to center the Windows application window: {error}");
                }
            }
        }
    }

    window
        .show()
        .map_err(|error| format!("Unable to show the application window: {error}"))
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
    #[cfg(not(windows))]
    let mut command = CommandBuilder::new(shell);
    #[cfg(windows)]
    let command = CommandBuilder::new(shell);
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
        session.writer.flush().expect("terminal input should flush");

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
fn get_process_id() -> u32 {
    std::process::id()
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

struct EnvMenuState {
    export_menu: Submenu<Wry>,
    export_external_menu: Submenu<Wry>,
    delete_menu: Submenu<Wry>,
    export_active: MenuItem<Wry>,
    export_external_active: MenuItem<Wry>,
    delete_active: MenuItem<Wry>,
    add_variable: MenuItem<Wry>,
}

struct FlowMenuState {
    export_menu: Submenu<Wry>,
    export_external_menu: Submenu<Wry>,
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
fn update_workspace_menus(
    app: tauri::AppHandle,
    workspaces: Vec<EnvMenuEntry>,
    active_id: String,
) -> Result<(), String> {
    let Some(menu) = app.menu() else { return Ok(()); };
    let workspace_item = menu.get("menu-workspace")
        .ok_or("Native Workspace menu is missing")?;
    let workspace_menu = workspace_item.as_submenu()
        .ok_or("Native Workspace menu is not a submenu")?;
    let active = workspaces.iter().position(|workspace| workspace.id == active_id);
    for (id, enabled) in [
        ("next-workspace", !workspaces.is_empty() && active.map_or(true, |index| index + 1 < workspaces.len())),
        ("previous-workspace", active.is_some_and(|index| index > 0)),
        ("export-workspace", active.is_some()),
        ("export-external-workspace", active.is_some()),
        ("delete-workspace", active.is_some() && workspaces.len() > 1),
    ] {
        let item = workspace_menu.get(id)
            .ok_or_else(|| format!("Native Workspace action is missing: {id}"))?;
        let item = item.as_menuitem()
            .ok_or_else(|| format!("Native Workspace action is not a menu item: {id}"))?;
        item.set_enabled(enabled).map_err(|error| error.to_string())?;
    }
    for (id, prefix) in [
        ("export-workspace-menu", "export-workspace"),
        ("export-external-workspace-menu", "export-external-workspace"),
        ("delete-workspace-menu", "delete-workspace"),
    ] {
        let item = workspace_menu.get(id)
            .ok_or_else(|| format!("Native Workspace submenu is missing: {id}"))?;
        let submenu = item.as_submenu()
            .ok_or_else(|| format!("Native Workspace action is not a submenu: {id}"))?;
        fill_env_submenu(&app, submenu, prefix, &workspaces)
            .map_err(|error| error.to_string())?;
        if id == "delete-workspace-menu" {
            submenu.set_enabled(workspaces.len() > 1).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
fn update_environment_menus(
    app: tauri::AppHandle,
    state: tauri::State<EnvMenuState>,
    environments: Vec<EnvMenuEntry>,
    has_active: bool,
    active_id: String,
) -> Result<(), String> {
    let map = |e: tauri::Error| e.to_string();
    fill_env_submenu(&app, &state.export_menu, "export-env", &environments).map_err(map)?;
    fill_env_submenu(
        &app,
        &state.export_external_menu,
        "export-external-env",
        &environments,
    )
    .map_err(map)?;
    fill_env_submenu(&app, &state.delete_menu, "delete-env", &environments).map_err(map)?;
    state.export_active.set_enabled(has_active).map_err(map)?;
    state
    .export_external_active
    .set_enabled(has_active)
    .map_err(map)?;
    state.delete_active.set_enabled(has_active).map_err(map)?;
    state
        .add_variable
        .set_enabled(!environments.is_empty())
        .map_err(map)?;
    if let Some(menu) = app.menu() {
        let item = menu.get("menu-environments").ok_or("Native Environments menu is missing")?;
        let submenu = item.as_submenu().ok_or("Native Environments menu is not a submenu")?;
        let index = environments.iter().position(|environment| environment.id == active_id);
        for (id, enabled) in [
            ("next-environment", !environments.is_empty() && index.map_or(true, |index| index + 1 < environments.len())),
            ("previous-environment", index.is_some_and(|index| index > 0)),
        ] {
            let item = submenu.get(id).ok_or_else(|| format!("Native environment action is missing: {id}"))?;
            item.as_menuitem().ok_or_else(|| format!("Native environment action is not a menu item: {id}"))?
                .set_enabled(enabled).map_err(map)?;
        }
    }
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
    fill_env_submenu(
        &app,
        &state.export_external_menu,
        "export-external-flow",
        &flows,
    )
    .map_err(map)?;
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

fn apply_window_menu_labels<R: tauri::Runtime>(
    menu: &tauri::menu::Menu<R>,
    labels: &HashMap<String, String>,
) -> Result<(), String> {
    let Some(item) = menu.get(tauri::menu::WINDOW_SUBMENU_ID) else {
        return Ok(());
    };
    let submenu = item
        .as_submenu()
        .ok_or("Tauri Window menu is not a submenu.")?;

    if let Some(text) = labels.get("menu-window") {
        submenu
            .set_text(text)
            .map_err(|error| format!("Unable to update Window menu label: {error}"))?;
    }

    let mut action_labels = window_menu_action_labels(labels).into_iter();
    for item in submenu
        .items()
        .map_err(|error| format!("Unable to read Window menu items: {error}"))?
    {
        let Some(predefined) = item.as_predefined_menuitem() else {
            continue;
        };
        if predefined
            .text()
            .map_err(|error| format!("Unable to read Window menu item label: {error}"))?
            .is_empty()
        {
            continue;
        }
        let Some(text) = action_labels.next() else {
            break;
        };
        if let Some(text) = text {
            predefined.set_text(text).map_err(|error| {
                format!("Unable to update Window menu item label: {error}")
            })?;
        }
    }

    Ok(())
}

fn window_menu_action_labels<'a>(
    labels: &'a HashMap<String, String>,
) -> [Option<&'a str>; 3] {
    [
        labels.get("window-minimize"),
        labels.get("window-zoom"),
        labels.get("window-close"),
    ]
    .map(|label| label.map(String::as_str))
}

// Troca o idioma dos itens fixos do menu nativo; itens dinâmicos já vêm com o nome do dado.
#[tauri::command]
fn set_native_menu_labels(
    app: tauri::AppHandle,
    labels: HashMap<String, String>,
) -> Result<(), String> {
    if let Some(menu) = app.menu() {
        apply_window_menu_labels(&menu, &labels)?;
        if let Ok(items) = menu.items() {
            apply_menu_labels(items, &labels);
        }
    }
    Ok(())
}

#[tauri::command]
fn set_native_menu_shortcuts(
    app: tauri::AppHandle,
    shortcuts: HashMap<String, String>,
) -> Result<(), String> {
    let Some(menu) = app.menu() else {
        return Ok(());
    };

    for (id, accelerator) in shortcuts {
        if let Some(item) = menu.get(&id) {
            if let Some(menu_item) = item.as_menuitem() {
                menu_item
                    .set_accelerator(Some(accelerator.as_str()))
                    .map_err(|error| {
                        format!("Unable to update accelerator for menu item '{id}': {error}")
                    })?;
            }
        }
    }

    Ok(())
}

fn clear_menu_accelerators(items: Vec<MenuItemKind<Wry>>) {
    for kind in items {
        match &kind {
            MenuItemKind::MenuItem(item) => {
                let _ = item.set_accelerator(None::<&str>);
            }
            MenuItemKind::Submenu(submenu) => {
                if let Ok(children) = submenu.items() {
                    clear_menu_accelerators(children);
                }
            }
            _ => {}
        }
    }
}

// Remove temporariamente os aceleradores do menu nativo para que a janela
// consiga capturar a combinação enquanto o usuário grava um novo atalho.
#[tauri::command]
fn clear_native_menu_shortcuts(app: tauri::AppHandle) {
    if let Some(menu) = app.menu() {
        if let Ok(items) = menu.items() {
            clear_menu_accelerators(items);
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WorkspaceProjectFile {
    relative_path: String,
    content: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GitWorkspaceStatus {
    is_repository: bool,
    status: String,
    log: String,
    graph: String,
    branch: String,
    branches: String,
    upstream: String,
    tracking: String,
    has_remote: bool,
    files: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GitFileDiff {
    original: String,
    modified: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GitWorkspaceFileEntry {
    path: String,
    is_directory: bool,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct WorkspaceProjectIndex {
    workspace_id: String,
    files: Vec<String>,
    #[serde(default)]
    generated_readme: Option<String>,
}

fn validate_project_file_path(relative_path: &str) -> Result<std::path::PathBuf, String> {
    let path = std::path::Path::new(relative_path);
    let components: Vec<_> = path.components().collect();
    let valid = match components.as_slice() {
        [std::path::Component::Normal(name)] => {
            matches!(name.to_str(), Some("workspace.cwsk" | "CARTEIRO-README.md"))
        }
        [std::path::Component::Normal(directory), std::path::Component::Normal(file)] => {
            match (directory.to_str(), file.to_str()) {
                (Some("requests"), Some(name)) => name.ends_with(".creq"),
                (Some("environments"), Some(name)) => name.ends_with(".cenv"),
                (Some("flows"), Some(name)) => name.ends_with(".cflow"),
                _ => false,
            }
        }
        _ => false,
    };
    if !valid {
        return Err(format!("Invalid workspace project path: {relative_path}"));
    }
    Ok(path.to_path_buf())
}

#[tauri::command]
fn sync_workspace_project(
    root_path: String,
    files: Vec<WorkspaceProjectFile>,
) -> Result<(), String> {
    let root = std::path::PathBuf::from(root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Workspace project root must be an existing absolute directory.".into());
    }
    let manifest_content = files
        .iter()
        .find(|file| file.relative_path == "workspace.cwsk")
        .ok_or_else(|| "Workspace project manifest is missing.".to_string())?;
    let manifest: serde_json::Value = serde_json::from_str(&manifest_content.content)
        .map_err(|error| format!("Workspace project manifest is invalid: {error}"))?;
    let workspace_id = manifest
        .get("id")
        .and_then(serde_json::Value::as_str)
        .ok_or_else(|| "Workspace project manifest does not contain an id.".to_string())?
        .to_string();

    let index_path = root.join(".carteiro-files.json");
    if index_path
        .symlink_metadata()
        .map(|metadata| metadata.file_type().is_symlink())
        .unwrap_or(false)
    {
        return Err("Refusing to overwrite a symbolic link in the workspace root.".into());
    }
    let (previous_files, mut generated_readme) = if index_path.exists() {
        let index: WorkspaceProjectIndex = std::fs::read_to_string(&index_path)
            .ok()
            .and_then(|contents| serde_json::from_str(&contents).ok())
            .ok_or_else(|| "Workspace project index is invalid.".to_string())?;
        if index.workspace_id != workspace_id {
            return Err("This folder is already linked to a different Carteiro workspace.".into());
        }
        (Some(index.files), index.generated_readme)
    } else if root.join("workspace.cwsk").exists() {
        let existing: serde_json::Value = std::fs::read_to_string(root.join("workspace.cwsk"))
            .ok()
            .and_then(|contents| serde_json::from_str(&contents).ok())
            .ok_or_else(|| {
                "This folder already contains an unrecognized workspace.cwsk.".to_string()
            })?;
        let existing_id = existing.get("id").and_then(serde_json::Value::as_str);
        if existing
            .get("projectVersion")
            .and_then(serde_json::Value::as_u64)
            != Some(1)
            || existing_id != Some(workspace_id.as_str())
        {
            return Err("This folder already contains a different Carteiro workspace.".into());
        }
        (None, None)
    } else {
        (None, None)
    };

    let gitignore_path = root.join(".gitignore");
    if gitignore_path
        .symlink_metadata()
        .map(|metadata| metadata.file_type().is_symlink())
        .unwrap_or(false)
    {
        return Err("Refusing to modify a symbolic-link .gitignore.".into());
    }

    let mut current_files = vec!["workspace.cwsk".to_string()];
    for file in &files {
        let relative_path = validate_project_file_path(&file.relative_path)?;
        if !current_files.contains(&file.relative_path) {
            current_files.push(file.relative_path.clone());
        }
        let parent = relative_path
            .parent()
            .map(|parent| root.join(parent))
            .unwrap_or_else(|| root.clone());
        if parent != root {
            if parent.exists()
                && std::fs::symlink_metadata(&parent)
                    .map(|metadata| metadata.file_type().is_symlink())
                    .unwrap_or(true)
            {
                return Err(format!(
                    "Refusing to write through a symbolic link: {}",
                    parent.display()
                ));
            }
            std::fs::create_dir_all(&parent)
                .map_err(|error| format!("Unable to create project directory: {error}"))?;
        }
        let target_path = root.join(relative_path);
        if target_path
            .symlink_metadata()
            .map(|metadata| metadata.file_type().is_symlink())
            .unwrap_or(false)
        {
            return Err(format!(
                "Refusing to overwrite a symbolic link: {}",
                target_path.display()
            ));
        }
        if file.relative_path == "CARTEIRO-README.md" {
            match std::fs::read_to_string(&target_path) {
                Ok(existing) => {
                    let previously_generated =
                        generated_readme.as_deref().unwrap_or(file.content.as_str());
                    if existing != previously_generated {
                        continue;
                    }
                }
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
                Err(error) => {
                    return Err(format!("Unable to read workspace README: {error}"));
                }
            }
            generated_readme = Some(file.content.clone());
        }
        let unchanged = match std::fs::read(&target_path) {
            Ok(existing) => existing == file.content.as_bytes(),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => false,
            Err(error) => {
                return Err(format!("Unable to read workspace project file: {error}"));
            }
        };
        if !unchanged {
            std::fs::write(target_path, &file.content)
                .map_err(|error| format!("Unable to write workspace project file: {error}"))?;
        }
    }

    if let Some(previous_files) = previous_files {
        for previous in previous_files {
            if current_files.contains(&previous) {
                continue;
            }
            let Ok(relative_path) = validate_project_file_path(&previous) else {
                continue;
            };
            let path = root.join(relative_path);
            if path.is_file()
                && !path
                    .symlink_metadata()
                    .map(|m| m.file_type().is_symlink())
                    .unwrap_or(true)
            {
                std::fs::remove_file(path)
                    .map_err(|error| format!("Unable to remove stale project file: {error}"))?;
            }
        }
    }
    let index_content = serde_json::to_vec_pretty(&WorkspaceProjectIndex {
        workspace_id,
        files: current_files,
        generated_readme,
    })
    .map_err(|error| format!("Unable to encode project index: {error}"))?;
    let index_unchanged = match std::fs::read(&index_path) {
        Ok(existing) => existing == index_content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => false,
        Err(error) => return Err(format!("Unable to read project file index: {error}")),
    };
    if !index_unchanged {
        std::fs::write(&index_path, index_content)
            .map_err(|error| format!("Unable to update project file index: {error}"))?;
    }

    let existing = std::fs::read_to_string(&gitignore_path).unwrap_or_default();
    if !existing
        .lines()
        .any(|line| line.trim() == "/environments/*.cenv")
    {
        let separator = if existing.is_empty() || existing.ends_with('\n') {
            ""
        } else {
            "\n"
        };
        let addition = format!("{separator}/environments/*.cenv\n");
        use std::io::Write;
        std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&gitignore_path)
            .and_then(|mut file| file.write_all(addition.as_bytes()))
            .map_err(|error| format!("Unable to protect environment files in Git: {error}"))?;
    }
    Ok(())
}

#[tauri::command]
fn get_workspace_project_directory(
    app: tauri::AppHandle,
    workspace_id: String,
) -> Result<String, String> {
    let safe_id: String = workspace_id
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || character == '-' || character == '_' {
                character
            } else {
                '_'
            }
        })
        .collect();
    if safe_id.is_empty() {
        return Err("Workspace id cannot be empty.".into());
    }
    let directory = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("Unable to locate application data directory: {error}"))?
        .join("workspace-projects")
        .join(safe_id);
    std::fs::create_dir_all(&directory)
        .map_err(|error| format!("Unable to create workspace project directory: {error}"))?;
    Ok(directory.to_string_lossy().into_owned())
}

fn run_git(root_path: &str, args: &[String]) -> Result<std::process::Output, String> {
    let root = std::path::Path::new(root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    if args.is_empty() {
        return Err("A Git command is required.".into());
    }
    if args.iter().any(|argument| {
        argument == "-C"
            || argument.starts_with("-C")
            || argument == "--git-dir"
            || argument.starts_with("--git-dir=")
            || argument == "--work-tree"
            || argument.starts_with("--work-tree=")
            || argument == "--exec-path"
            || argument.starts_with("--exec-path=")
            || argument == "-c"
            || argument.starts_with("--config-env")
    }) {
        return Err(
            "Git path/config override options are not allowed in workspace commands.".into(),
        );
    }
    std::process::Command::new("git")
        .args(args)
        .current_dir(root)
        .output()
        .map_err(|error| format!("Unable to run Git: {error}"))
}

fn git_output_text(output: &std::process::Output) -> String {
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    if output.status.success() {
        stdout
    } else if stderr.is_empty() {
        format!("Git exited with status {}.", output.status)
    } else {
        stderr
    }
}

#[tauri::command]
fn git_workspace_command(root_path: String, args: Vec<String>) -> Result<String, String> {
    let output = run_git(&root_path, &args)?;
    if output.status.success() {
        Ok(git_output_text(&output))
    } else {
        Err(git_output_text(&output))
    }
}

#[tauri::command]
fn git_workspace_file_diff(
    root_path: String,
    relative_path: String,
) -> Result<GitFileDiff, String> {
    use std::path::{Component, Path};

    let path = Path::new(&relative_path);
    if path.as_os_str().is_empty()
        || path.is_absolute()
        || path
            .components()
            .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err("Git diff path must be a safe relative file path.".into());
    }

    let root = Path::new(&root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    let file_path = root.join(path);
    let mut inspected_path = root.to_path_buf();
    for component in path.components() {
        inspected_path.push(component);
        match inspected_path.symlink_metadata() {
            Ok(metadata) if metadata.file_type().is_symlink() => {
                return Err("Refusing to read a symbolic link for Git diff.".into());
            }
            Ok(_) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => break,
            Err(error) => return Err(format!("Unable to inspect changed file: {error}")),
        }
    }

    let relative_git_path = relative_path.replace('\\', "/");
    let original_output = run_git(
        &root_path,
        &["show".into(), format!("HEAD:{relative_git_path}")],
    )?;
    let original = if original_output.status.success() {
        original_output.stdout
    } else {
        Vec::new()
    };
    let modified = match std::fs::read(&file_path) {
        Ok(contents) => contents,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Vec::new(),
        Err(error) => return Err(format!("Unable to read changed file: {error}")),
    };
    if original.contains(&0) || modified.contains(&0) {
        return Err("Binary files cannot be opened in the source diff editor.".into());
    }

    Ok(GitFileDiff {
        original: String::from_utf8_lossy(&original).into_owned(),
        modified: String::from_utf8_lossy(&modified).into_owned(),
    })
}

fn validate_workspace_fs_path(
    root: &std::path::Path,
    relative_path: &str,
    allow_missing_leaf: bool,
) -> Result<std::path::PathBuf, String> {
    use std::path::Component;
    let relative = std::path::Path::new(relative_path);
    if relative.as_os_str().is_empty()
        || relative.is_absolute()
        || relative
            .components()
            .any(|component| !matches!(component, Component::Normal(name) if name != ".git"))
    {
        return Err("Workspace file path must be a safe path inside the repository.".into());
    }
    let mut path = root.to_path_buf();
    let components: Vec<_> = relative.components().collect();
    for (index, component) in components.iter().enumerate() {
        let Component::Normal(name) = component else {
            return Err("Workspace file path contains an invalid component.".into());
        };
        path.push(name);
        match path.symlink_metadata() {
            Ok(metadata) if metadata.file_type().is_symlink() => {
                return Err("Workspace file operations do not follow symbolic links.".into());
            }
            Ok(metadata) if index + 1 < components.len() && !metadata.is_dir() => {
                return Err("A parent path component is not a directory.".into());
            }
            Ok(_) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                if !allow_missing_leaf || index + 1 < components.len() {
                    return Err(format!("Workspace path does not exist: {relative_path}"));
                }
            }
            Err(error) => return Err(format!("Unable to inspect workspace path: {error}")),
        }
    }
    Ok(path)
}

fn copy_workspace_entry(
    source: &std::path::Path,
    destination: &std::path::Path,
) -> Result<(), String> {
    let metadata = source
        .symlink_metadata()
        .map_err(|error| format!("Unable to inspect copy source: {error}"))?;
    if metadata.file_type().is_symlink() {
        return Err("Workspace file operations do not copy symbolic links.".into());
    }
    if metadata.is_dir() {
        let source = source
            .canonicalize()
            .map_err(|error| format!("Unable to resolve copy source: {error}"))?;
        let destination_parent = destination
            .parent()
            .ok_or_else(|| "Copy destination must be inside the workspace.".to_string())?
            .canonicalize()
            .map_err(|error| format!("Unable to resolve copy destination: {error}"))?;
        let destination = destination_parent.join(
            destination
                .file_name()
                .ok_or_else(|| "Copy destination must have a file name.".to_string())?,
        );
        if destination.starts_with(&source) {
            return Err("Cannot copy a folder into itself or one of its descendants.".into());
        }
        std::fs::create_dir(&destination)
            .map_err(|error| format!("Unable to create destination directory: {error}"))?;
        for entry in std::fs::read_dir(source)
            .map_err(|error| format!("Unable to read source directory: {error}"))?
        {
            let entry =
                entry.map_err(|error| format!("Unable to read directory entry: {error}"))?;
            copy_workspace_entry(&entry.path(), &destination.join(entry.file_name()))?;
        }
    } else if metadata.is_file() {
        std::fs::copy(source, destination)
            .map_err(|error| format!("Unable to copy workspace file: {error}"))?;
    } else {
        return Err("Unsupported workspace file type.".into());
    }
    Ok(())
}

fn walk_workspace_files(
    directory: &std::path::Path,
    root: &std::path::Path,
    entries: &mut Vec<GitWorkspaceFileEntry>,
) -> Result<(), String> {
    for entry in std::fs::read_dir(directory)
        .map_err(|error| format!("Unable to list workspace files: {error}"))?
    {
        let entry =
            entry.map_err(|error| format!("Unable to list workspace file entry: {error}"))?;
        let name = entry.file_name();
        if name == ".git" {
            continue;
        }
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Unable to inspect workspace entry: {error}"))?;
        if file_type.is_symlink() || (!file_type.is_dir() && !file_type.is_file()) {
            continue;
        }
        let path = entry.path();
        let relative_path = path
            .strip_prefix(root)
            .map_err(|error| format!("Unable to relativize workspace entry: {error}"))?
            .to_string_lossy()
            .replace('\\', "/");
        entries.push(GitWorkspaceFileEntry {
            path: relative_path,
            is_directory: file_type.is_dir(),
        });
        if file_type.is_dir() {
            walk_workspace_files(&path, root, entries)?;
        }
    }
    Ok(())
}

#[tauri::command]
fn git_workspace_list_files(root_path: String) -> Result<Vec<GitWorkspaceFileEntry>, String> {
    let root = std::path::Path::new(&root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    let mut entries = Vec::new();
    walk_workspace_files(root, root, &mut entries)?;
    entries.sort_by(|left, right| left.path.cmp(&right.path));
    Ok(entries)
}

#[tauri::command]
fn git_workspace_read_file(root_path: String, relative_path: String) -> Result<String, String> {
    let root = std::path::Path::new(&root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    let path = validate_workspace_fs_path(root, &relative_path, false)?;
    if !path.is_file() {
        return Err("Selected workspace entry is not a regular file.".into());
    }
    std::fs::read_to_string(path).map_err(|error| format!("Unable to read text file: {error}"))
}

#[tauri::command]
fn git_workspace_write_file(
    root_path: String,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let root = std::path::Path::new(&root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    let path = validate_workspace_fs_path(root, &relative_path, false)?;
    if !path.is_file() {
        return Err("Selected workspace entry is not a regular file.".into());
    }
    let current = std::fs::read(&path)
        .map_err(|error| format!("Unable to read workspace file before saving: {error}"))?;
    if current != content.as_bytes() {
        std::fs::write(path, content)
            .map_err(|error| format!("Unable to save workspace file: {error}"))?;
    }
    Ok(())
}

#[tauri::command]
fn git_workspace_file_operation(
    root_path: String,
    operation: String,
    relative_path: String,
    destination_path: Option<String>,
) -> Result<(), String> {
    let root = std::path::Path::new(&root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    let source =
        validate_workspace_fs_path(root, &relative_path, operation.starts_with("create_"))?;
    match operation.as_str() {
        "create_file" => {
            let Some(parent) = source.parent() else {
                return Err("Cannot create a file at the repository root.".into());
            };
            if !parent.is_dir() {
                return Err("The parent folder does not exist.".into());
            }
            std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&source)
                .map_err(|error| format!("Unable to create file: {error}"))?;
        }
        "create_directory" => {
            if source.parent().is_none_or(|parent| !parent.is_dir()) {
                return Err("The parent folder does not exist.".into());
            }
            std::fs::create_dir(&source)
                .map_err(|error| format!("Unable to create folder: {error}"))?;
        }
        "delete" => {
            let metadata = source
                .symlink_metadata()
                .map_err(|error| format!("Unable to inspect delete target: {error}"))?;
            if metadata.is_dir() {
                std::fs::remove_dir_all(source)
                    .map_err(|error| format!("Unable to delete folder: {error}"))?;
            } else {
                std::fs::remove_file(source)
                    .map_err(|error| format!("Unable to delete file: {error}"))?;
            }
        }
        "copy" | "move" => {
            let destination = destination_path
                .as_deref()
                .ok_or_else(|| "A destination path is required.".to_string())?;
            let target = validate_workspace_fs_path(root, destination, true)?;
            if target.exists() {
                return Err("The destination already exists.".into());
            }
            if target.parent().is_none_or(|parent| !parent.is_dir()) {
                return Err("The destination parent folder does not exist.".into());
            }
            if source.is_dir() {
                let source = source
                    .canonicalize()
                    .map_err(|error| format!("Unable to resolve move source: {error}"))?;
                let destination_parent = target
                    .parent()
                    .ok_or_else(|| "Destination must be inside the workspace.".to_string())?
                    .canonicalize()
                    .map_err(|error| format!("Unable to resolve destination: {error}"))?;
                if destination_parent
                    .join(
                        target
                            .file_name()
                            .ok_or_else(|| "Destination must have a file name.".to_string())?,
                    )
                    .starts_with(&source)
                {
                    return Err(
                        "Cannot move a folder into itself or one of its descendants.".into(),
                    );
                }
            }
            if operation == "copy" {
                copy_workspace_entry(&source, &target)?;
            } else {
                std::fs::rename(source, target)
                    .map_err(|error| format!("Unable to move workspace entry: {error}"))?;
            }
        }
        _ => return Err(format!("Unsupported workspace file operation: {operation}")),
    }
    Ok(())
}

#[tauri::command]
fn git_clone_repository(remote_url: String, destination_path: String) -> Result<(), String> {
    let destination = std::path::Path::new(&destination_path);
    if !destination.is_absolute() || destination.exists() {
        return Err("Clone destination must be a new absolute path.".into());
    }
    let parent = destination
        .parent()
        .filter(|parent| parent.is_dir())
        .ok_or_else(|| "Clone destination parent must be an existing directory.".to_string())?;
    let name = destination
        .file_name()
        .ok_or_else(|| "Clone destination must have a folder name.".to_string())?;
    let output = std::process::Command::new("git")
        .arg("clone")
        .arg("--")
        .arg(remote_url)
        .arg(name)
        .current_dir(parent)
        .env("GIT_TERMINAL_PROMPT", "0")
        .output()
        .map_err(|error| format!("Unable to run Git clone: {error}"))?;
    if output.status.success() {
        Ok(())
    } else {
        let clone_error = git_output_text(&output);
        if destination.exists() {
            std::fs::remove_dir_all(destination).map_err(|error| {
                format!("{clone_error}\nUnable to remove incomplete clone: {error}")
            })?;
        }
        Err(clone_error)
    }
}

fn atomic_replace_workspace_file(path: &std::path::Path, contents: &[u8]) -> Result<(), String> {
    use std::io::Write;
    use std::time::{SystemTime, UNIX_EPOCH};

    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| format!("Unable to create temporary file name: {error}"))?
        .as_nanos();
    let temporary_path = path.with_file_name(format!(
        ".carteiro-rebind-{}-{nonce}.tmp",
        std::process::id()
    ));
    let result = (|| {
        let mut temporary_file = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary_path)
            .map_err(|error| format!("Unable to create temporary workspace file: {error}"))?;
        temporary_file
            .write_all(contents)
            .map_err(|error| format!("Unable to write temporary workspace file: {error}"))?;
        temporary_file
            .sync_all()
            .map_err(|error| format!("Unable to sync temporary workspace file: {error}"))?;
        std::fs::rename(&temporary_path, path)
            .map_err(|error| format!("Unable to replace workspace file: {error}"))
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(temporary_path);
    }
    result
}

#[tauri::command]
fn git_workspace_rebind_project(
    root_path: String,
    expected_workspace_id: String,
    new_workspace_id: String,
) -> Result<(), String> {
    let root = std::path::Path::new(&root_path);
    if !root.is_absolute() || !root.is_dir() {
        return Err("Git workspace path must be an existing absolute directory.".into());
    }
    if expected_workspace_id.is_empty()
        || new_workspace_id.is_empty()
        || expected_workspace_id == new_workspace_id
    {
        return Err("Workspace IDs must be non-empty and different.".into());
    }

    let manifest_path = root.join("workspace.cwsk");
    if manifest_path
        .symlink_metadata()
        .map_err(|error| format!("Unable to inspect workspace manifest: {error}"))?
        .file_type()
        .is_symlink()
    {
        return Err("Refusing to modify a symbolic-link workspace manifest.".into());
    }
    let manifest_bytes = std::fs::read(&manifest_path)
        .map_err(|error| format!("Unable to read workspace manifest: {error}"))?;
    let mut manifest: serde_json::Value = serde_json::from_slice(&manifest_bytes)
        .map_err(|error| format!("Workspace manifest is invalid: {error}"))?;
    if manifest.get("id").and_then(serde_json::Value::as_str)
        != Some(expected_workspace_id.as_str())
    {
        return Err("Workspace manifest ID changed before it could be rebound.".into());
    }
    manifest["id"] = serde_json::Value::String(new_workspace_id.clone());
    let updated_manifest = serde_json::to_vec_pretty(&manifest)
        .map_err(|error| format!("Unable to encode workspace manifest: {error}"))?;

    let index_path = root.join(".carteiro-files.json");
    let original_index = match index_path.symlink_metadata() {
        Ok(metadata) if metadata.file_type().is_symlink() => {
            return Err("Refusing to modify a symbolic-link workspace index.".into());
        }
        Ok(metadata) if metadata.is_file() => {
            let bytes = std::fs::read(&index_path)
                .map_err(|error| format!("Unable to read workspace index: {error}"))?;
            let mut index: WorkspaceProjectIndex = serde_json::from_slice(&bytes)
                .map_err(|error| format!("Workspace project index is invalid: {error}"))?;
            if index.workspace_id != expected_workspace_id {
                return Err("Workspace project index belongs to a different workspace.".into());
            }
            index.workspace_id = new_workspace_id;
            let updated = serde_json::to_vec_pretty(&index)
                .map_err(|error| format!("Unable to encode workspace index: {error}"))?;
            Some((bytes, updated))
        }
        Ok(_) => return Err("Workspace project index is not a regular file.".into()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => None,
        Err(error) => return Err(format!("Unable to inspect workspace index: {error}")),
    };

    if let Some((original_index, updated_index)) = original_index {
        atomic_replace_workspace_file(&index_path, &updated_index)?;
        if let Err(error) = atomic_replace_workspace_file(&manifest_path, &updated_manifest) {
            if let Err(rollback_error) = atomic_replace_workspace_file(&index_path, &original_index)
            {
                return Err(format!(
                    "{error}\nUnable to roll back the workspace index: {rollback_error}"
                ));
            }
            return Err(error);
        }
    } else {
        atomic_replace_workspace_file(&manifest_path, &updated_manifest)?;
    }
    Ok(())
}

#[tauri::command]
fn git_workspace_status(root_path: String) -> Result<GitWorkspaceStatus, String> {
    let root = std::path::Path::new(&root_path);
    let git_directory = root.join(".git");
    if !git_directory.exists() {
        return Ok(GitWorkspaceStatus {
            is_repository: false,
            status: String::new(),
            log: String::new(),
            graph: String::new(),
            branch: String::new(),
            branches: String::new(),
            upstream: String::new(),
            tracking: String::new(),
            has_remote: false,
            files: Vec::new(),
        });
    }

    let top_level_args = vec!["rev-parse".into(), "--show-toplevel".into()];
    let top_level = run_git(&root_path, &top_level_args)?;
    if !top_level.status.success() {
        return Err(git_output_text(&top_level));
    }
    let repository_root = String::from_utf8_lossy(&top_level.stdout)
        .trim()
        .to_string();
    let workspace_root = root
        .canonicalize()
        .map_err(|error| format!("Unable to resolve Git workspace folder: {error}"))?;
    let repository_root = std::path::PathBuf::from(repository_root)
        .canonicalize()
        .map_err(|error| format!("Unable to resolve Git repository folder: {error}"))?;
    if repository_root != workspace_root {
        return Ok(GitWorkspaceStatus {
            is_repository: false,
            status: String::new(),
            log: String::new(),
            graph: String::new(),
            branch: String::new(),
            branches: String::new(),
            upstream: String::new(),
            tracking: String::new(),
            has_remote: false,
            files: Vec::new(),
        });
    }

    let status_args = vec!["status".into(), "--short".into(), "--branch".into()];
    let log_args = vec![
        "log".into(),
        "-n".into(),
        "30".into(),
        "--format=%h%x09%s%x09%an".into(),
    ];
    let graph_args = vec![
        "log".into(),
        "--graph".into(),
        "--decorate".into(),
        "--all".into(),
        "--oneline".into(),
        "-n".into(),
        "60".into(),
    ];
    let branch_args = vec!["branch".into(), "--show-current".into()];
    let branches_args = vec![
        "for-each-ref".into(),
        "--format=%(refname)%09%(HEAD)%09%(upstream:short)%09%(upstream:track)%09%(objectname:short)%09%(subject)".into(),
        "refs/heads".into(),
        "refs/remotes".into(),
    ];
    let upstream_args = vec![
        "rev-parse".into(),
        "--abbrev-ref".into(),
        "--symbolic-full-name".into(),
        "@{upstream}".into(),
    ];
    let remotes_args = vec!["remote".into()];
    let files_args = vec![
        "ls-files".into(),
        "--cached".into(),
        "--others".into(),
        "--exclude-standard".into(),
        "-z".into(),
    ];
    let status = run_git(&root_path, &status_args)?;
    if !status.status.success() {
        return Err(git_output_text(&status));
    }
    let log = run_git(&root_path, &log_args)?;
    let graph = run_git(&root_path, &graph_args)?;
    let branch = run_git(&root_path, &branch_args)?;
    let branches = run_git(&root_path, &branches_args)?;
    let upstream = run_git(&root_path, &upstream_args)?;
    let remotes = run_git(&root_path, &remotes_args)?;
    let files = run_git(&root_path, &files_args)?;
    if !files.status.success() {
        return Err(git_output_text(&files));
    }
    Ok(GitWorkspaceStatus {
        is_repository: true,
        status: git_output_text(&status),
        log: if log.status.success() {
            git_output_text(&log)
        } else {
            String::new()
        },
        graph: if graph.status.success() {
            git_output_text(&graph)
        } else {
            String::new()
        },
        branch: git_output_text(&branch),
        branches: if branches.status.success() {
            git_output_text(&branches)
        } else {
            String::new()
        },
        upstream: if upstream.status.success() {
            git_output_text(&upstream)
        } else {
            String::new()
        },
        tracking: if upstream.status.success() {
            let upstream_name = String::from_utf8_lossy(&upstream.stdout).trim().to_string();
            if upstream_name.is_empty() {
                String::new()
            } else {
                let args = vec![
                    "rev-list".into(),
                    "--left-right".into(),
                    "--count".into(),
                    format!("{upstream_name}...HEAD"),
                ];
                run_git(&root_path, &args)
                    .ok()
                    .filter(|output| output.status.success())
                    .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_string())
                    .unwrap_or_default()
            }
        } else {
            String::new()
        },
        has_remote: remotes.status.success()
            && !String::from_utf8_lossy(&remotes.stdout).trim().is_empty(),
        files: String::from_utf8_lossy(&files.stdout)
            .split('\0')
            .filter(|path| !path.is_empty())
            .map(str::to_string)
            .collect(),
    })
}

#[cfg(test)]
mod workspace_git_tests {
    use super::{
        git_workspace_command, git_workspace_file_diff, git_workspace_file_operation,
        git_workspace_list_files, git_workspace_read_file, git_workspace_rebind_project,
        git_workspace_status, git_workspace_write_file, sync_workspace_project,
        validate_project_file_path, WorkspaceProjectFile, WorkspaceProjectIndex,
    };
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static TEMP_PATH_COUNTER: AtomicU64 = AtomicU64::new(0);

    fn temporary_workspace_path() -> std::path::PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system time should be valid")
            .as_nanos();
        let sequence = TEMP_PATH_COUNTER.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!(
            "carteiro-git-test-{}-{nonce}-{sequence}",
            std::process::id()
        ))
    }

    #[test]
    fn workspace_project_paths_cannot_escape_generated_directories() {
        assert!(validate_project_file_path("workspace.cwsk").is_ok());
        assert!(validate_project_file_path("CARTEIRO-README.md").is_ok());
        assert!(validate_project_file_path("requests/request-1.creq").is_ok());
        assert!(validate_project_file_path("../outside.creq").is_err());
        assert!(validate_project_file_path("requests/../../outside.creq").is_err());
        assert!(validate_project_file_path("environments/private.json").is_err());
    }

    #[test]
    fn rebinding_a_cloned_workspace_updates_manifest_and_index() {
        let root = temporary_workspace_path();
        std::fs::create_dir_all(&root).expect("temporary workspace should be created");
        std::fs::write(
            root.join("workspace.cwsk"),
            r#"{"id":"original-workspace","projectVersion":1}"#,
        )
        .expect("workspace manifest should be written");
        std::fs::write(
            root.join(".carteiro-files.json"),
            r#"{"workspaceId":"original-workspace","files":["workspace.cwsk"]}"#,
        )
        .expect("workspace index should be written");

        git_workspace_rebind_project(
            root.to_string_lossy().to_string(),
            "original-workspace".into(),
            "cloned-workspace".into(),
        )
        .expect("cloned workspace ID should be rebound");

        let manifest: serde_json::Value = serde_json::from_slice(
            &std::fs::read(root.join("workspace.cwsk"))
                .expect("rebound workspace manifest should be readable"),
        )
        .expect("rebound workspace manifest should remain valid JSON");
        let index: WorkspaceProjectIndex = serde_json::from_slice(
            &std::fs::read(root.join(".carteiro-files.json"))
                .expect("rebound workspace index should be readable"),
        )
        .expect("rebound workspace index should remain valid JSON");
        assert_eq!(manifest["id"], "cloned-workspace");
        assert_eq!(index.workspace_id, "cloned-workspace");
        assert_eq!(index.files, vec!["workspace.cwsk"]);
        std::fs::remove_dir_all(root).expect("temporary workspace should be removed");
    }

    #[test]
    fn project_sync_ignores_environment_files_and_git_status_works() {
        let root = temporary_workspace_path();
        std::fs::create_dir_all(&root).expect("temporary workspace should be created");
        let root_path = root.to_string_lossy().to_string();
        sync_workspace_project(
            root_path.clone(),
            vec![
                WorkspaceProjectFile {
                    relative_path: "workspace.cwsk".into(),
                    content: r#"{"id":"workspace-test","projectVersion":1}"#.into(),
                },
                WorkspaceProjectFile {
                    relative_path: "environments/private.cenv".into(),
                    content: r#"{"name":"Private","variables":[]}"#.into(),
                },
                WorkspaceProjectFile {
                    relative_path: "CARTEIRO-README.md".into(),
                    content: "# Workspace\n".into(),
                },
            ],
        )
        .expect("workspace files should be synced");
        std::fs::write(root.join("CARTEIRO-README.md"), "# Custom workspace\n")
            .expect("custom workspace README should be writable");
        sync_workspace_project(
            root_path.clone(),
            vec![
                WorkspaceProjectFile {
                    relative_path: "workspace.cwsk".into(),
                    content: r#"{"id":"workspace-test","projectVersion":1}"#.into(),
                },
                WorkspaceProjectFile {
                    relative_path: "environments/private.cenv".into(),
                    content: r#"{"name":"Private","variables":[]}"#.into(),
                },
                WorkspaceProjectFile {
                    relative_path: "CARTEIRO-README.md".into(),
                    content: "# Workspace\n".into(),
                },
            ],
        )
        .expect("project sync should preserve a manually edited README");
        assert_eq!(
            std::fs::read_to_string(root.join("CARTEIRO-README.md"))
                .expect("custom README should still exist"),
            "# Custom workspace\n"
        );
        let status =
            git_workspace_status(root_path.clone()).expect("Git workspace status should load");
        assert!(!status.is_repository);
        git_workspace_command(root_path.clone(), vec!["init".into()])
            .expect("Git repository should initialize");
        let status = git_workspace_status(root_path.clone())
            .expect("initialized Git workspace status should load");
        assert!(status.is_repository);
        assert!(status.status.contains("workspace.cwsk"));
        assert!(!status.status.contains("private.cenv"));
        assert!(status.files.iter().any(|path| path == "CARTEIRO-README.md"));
        assert!(root.join("CARTEIRO-README.md").is_file());
        let ignored_status = git_workspace_command(
            root_path.clone(),
            vec!["check-ignore".into(), "environments/private.cenv".into()],
        )
        .expect("environment file should be ignored");
        assert!(ignored_status.contains("environments/private.cenv"));

        git_workspace_command(
            root_path.clone(),
            vec!["config".into(), "user.name".into(), "Carteiro Test".into()],
        )
        .expect("test commit author should be configured");
        git_workspace_command(
            root_path.clone(),
            vec![
                "config".into(),
                "user.email".into(),
                "carteiro-test@example.invalid".into(),
            ],
        )
        .expect("test commit email should be configured");
        git_workspace_command(
            root_path.clone(),
            vec![
                "add".into(),
                "--".into(),
                "workspace.cwsk".into(),
                "CARTEIRO-README.md".into(),
            ],
        )
        .expect("workspace manifest and README should stage");
        git_workspace_command(
            root_path.clone(),
            vec!["commit".into(), "-m".into(), "initial workspace".into()],
        )
        .expect("test workspace commit should be created");
        std::fs::write(root.join("CARTEIRO-README.md"), "# Updated workspace\n")
            .expect("tracked file should be modified");
        let diff = git_workspace_file_diff(root_path.clone(), "CARTEIRO-README.md".into())
            .expect("tracked file diff should load");
        assert_eq!(diff.original, "# Custom workspace\n");
        assert_eq!(diff.modified, "# Updated workspace\n");
        std::fs::write(root.join("new-file.txt"), "new content\n")
            .expect("untracked file should be created");
        let diff = git_workspace_file_diff(root_path.clone(), "new-file.txt".into())
            .expect("untracked file diff should load");
        assert!(diff.original.is_empty());
        assert_eq!(diff.modified, "new content\n");
        assert!(git_workspace_file_diff(root_path.clone(), "../outside".into()).is_err());
        assert_eq!(
            git_workspace_read_file(root_path.clone(), "new-file.txt".into())
                .expect("workspace file should be readable"),
            "new content\n"
        );
        git_workspace_write_file(
            root_path.clone(),
            "new-file.txt".into(),
            "saved content\n".into(),
        )
        .expect("workspace file should be writable");
        git_workspace_file_operation(
            root_path.clone(),
            "copy".into(),
            "new-file.txt".into(),
            Some("copied-file.txt".into()),
        )
        .expect("workspace file should be copyable");
        assert_eq!(
            git_workspace_read_file(root_path.clone(), "copied-file.txt".into())
                .expect("copied file should be readable"),
            "saved content\n"
        );
        git_workspace_file_operation(
            root_path.clone(),
            "create_directory".into(),
            "new-folder".into(),
            None,
        )
        .expect("workspace folder should be creatable");
        let entries =
            git_workspace_list_files(root_path.clone()).expect("workspace tree should be listed");
        assert!(entries
            .iter()
            .any(|entry| entry.path == "new-folder" && entry.is_directory));
        assert!(!entries.iter().any(|entry| entry.path.starts_with(".git/")));
        assert!(git_workspace_read_file(root_path.clone(), "../outside".into()).is_err());
        assert!(
            git_workspace_write_file(root_path.clone(), "../outside".into(), "unsafe".into(),)
                .is_err()
        );
        assert!(git_workspace_file_operation(
            root_path.clone(),
            "copy".into(),
            "new-folder".into(),
            Some("new-folder/nested".into()),
        )
        .is_err());
        assert!(git_workspace_file_operation(
            root_path.clone(),
            "move".into(),
            "new-folder".into(),
            Some("new-folder/nested".into()),
        )
        .is_err());
        git_workspace_file_operation(
            root_path.clone(),
            "create_file".into(),
            "new-folder/created-file.txt".into(),
            None,
        )
        .expect("workspace file should be creatable");
        git_workspace_file_operation(
            root_path.clone(),
            "move".into(),
            "new-folder/created-file.txt".into(),
            Some("new-folder/renamed-file.txt".into()),
        )
        .expect("workspace file should be movable");
        assert!(!root.join("new-folder/created-file.txt").exists());
        assert!(root.join("new-folder/renamed-file.txt").is_file());
        git_workspace_file_operation(
            root_path.clone(),
            "delete".into(),
            "new-folder/renamed-file.txt".into(),
            None,
        )
        .expect("workspace file should be deletable");
        assert!(!root.join("new-folder/renamed-file.txt").exists());
        git_workspace_command(
            root_path.clone(),
            vec!["branch".into(), "feature/git-panel".into()],
        )
        .expect("test branch should be created");
        git_workspace_command(
            root_path.clone(),
            vec!["switch".into(), "--".into(), "feature/git-panel".into()],
        )
        .expect("test branch should be checked out");
        let status = git_workspace_status(root_path.clone())
            .expect("commit graph and branch status should load");
        assert_eq!(status.branch, "feature/git-panel");
        assert!(status.graph.contains("initial workspace"));
        assert!(status.branches.contains("refs/heads/feature/git-panel"));

        git_workspace_command(
            root_path.clone(),
            vec![
                "remote".into(),
                "add".into(),
                "origin".into(),
                root_path.clone(),
            ],
        )
        .expect("test remote should be configured");
        let status = git_workspace_status(root_path.clone()).expect("remote status should load");
        assert!(status.has_remote);

        std::fs::remove_dir_all(root).expect("temporary workspace should be removed");
    }

    #[test]
    fn git_status_only_uses_a_repository_initialized_for_the_workspace_folder() {
        let parent = temporary_workspace_path();
        let root = parent.join("workspace");
        std::fs::create_dir_all(&root).expect("workspace folder should be created");
        let parent_path = parent.to_string_lossy().to_string();
        let root_path = root.to_string_lossy().to_string();

        git_workspace_command(parent_path, vec!["init".into()])
            .expect("parent Git repository should initialize");
        let status = git_workspace_status(root_path)
            .expect("workspace Git status should load without an initialized repository");

        assert!(!status.is_repository);
        std::fs::remove_dir_all(parent).expect("temporary workspace should be removed");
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
fn default_window_menu<R: tauri::Runtime>(
    app_handle: &tauri::AppHandle<R>,
) -> Result<MenuItemKind<R>, Box<dyn std::error::Error>> {
    let default_menu = tauri::menu::Menu::default(app_handle)?;
    default_menu
        .get(tauri::menu::WINDOW_SUBMENU_ID)
        .ok_or_else(|| {
            std::io::Error::new(
                std::io::ErrorKind::NotFound,
                "Tauri default Window menu was not found.",
            )
            .into()
        })
}

fn uses_tauri_default_window_menu(target_os: &str) -> bool {
    target_os == "macos"
}

#[cfg(test)]
mod window_menu_tests {
    use super::uses_tauri_default_window_menu;
    #[cfg(not(target_os = "macos"))]
    use super::apply_window_menu_labels;
    use super::window_menu_action_labels;
    use std::collections::HashMap;

    #[test]
    fn window_menu_action_labels_follow_the_native_action_order() {
        let labels = HashMap::from([
            ("window-minimize".to_string(), "Réduire".to_string()),
            ("window-zoom".to_string(), "Zoom".to_string()),
            ("window-close".to_string(), "Fermer la fenêtre".to_string()),
        ]);

        assert_eq!(
            window_menu_action_labels(&labels),
            [
                Some("Réduire"),
                Some("Zoom"),
                Some("Fermer la fenêtre")
            ]
        );
    }

    #[test]
    fn only_macos_uses_tauri_default_window_menu() {
        assert_eq!(
            uses_tauri_default_window_menu(std::env::consts::OS),
            cfg!(target_os = "macos")
        );
        assert!(uses_tauri_default_window_menu("macos"));
        assert!(!uses_tauri_default_window_menu("windows"));
        assert!(!uses_tauri_default_window_menu("linux"));
    }

    #[cfg(not(target_os = "macos"))]
    #[test]
    fn tauri_default_window_menu_contains_the_standard_window_actions() {
        let app = tauri::test::mock_app();
        let menu =
            tauri::menu::Menu::default(app.handle()).expect("Tauri default menu exists");
        let labels = HashMap::from([
            ("menu-window".to_string(), "Fenêtre".to_string()),
            ("window-minimize".to_string(), "Réduire".to_string()),
            ("window-zoom".to_string(), "Zoom".to_string()),
            ("window-close".to_string(), "Fermer la fenêtre".to_string()),
        ]);
        apply_window_menu_labels(&menu, &labels)
            .expect("Window menu labels should be updated");

        let window_menu = menu
            .get(tauri::menu::WINDOW_SUBMENU_ID)
            .expect("Tauri default Window menu exists");
        assert_eq!(
            window_menu.id().as_ref(),
            tauri::menu::WINDOW_SUBMENU_ID
        );

        let submenu = window_menu
            .as_submenu()
            .expect("Tauri default Window menu is a submenu");
        assert_eq!(
            submenu.text().expect("Window menu title is readable"),
            "Fenêtre"
        );
        let labels = submenu
            .items()
            .expect("Tauri default Window menu items are readable")
            .iter()
            .map(|item| {
                item.as_predefined_menuitem()
                    .expect("default Window menu items are predefined")
                    .text()
                    .expect("default Window menu item text is readable")
            })
            .collect::<Vec<_>>();

        #[cfg(target_os = "windows")]
        assert_eq!(labels, ["Réduire", "Zoom", "Fermer la fenêtre"]);
        #[cfg(not(any(target_os = "macos", target_os = "windows")))]
        assert_eq!(labels, ["Réduire", "Zoom", "Fermer la fenêtre"]);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Corrige o bug de tela preta em ambientes Linux (XFCE, GNOME com certas GPUs/drivers)
    #[cfg(target_os = "linux")]
    std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");

    tauri::Builder::default()
        .manage(TerminalSessions::default())
        .manage(RequestCancellationState::default())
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
                #[cfg(target_os = "windows")]
                window.hide()?;
                #[cfg(target_os = "linux")]
                window.set_icon(tauri::image::Image::from_bytes(include_bytes!(
                    "../icons/128x128@2x.png"
                ))?)?;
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
            let import_openapi =
                MenuItemBuilder::with_id("import-openapi", "Import OpenAPI Contract...")
                    .build(app)?;
            let export_openapi =
                MenuItemBuilder::with_id("export-openapi-documentation", "Export OpenAPI Documentation...")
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
            let cookie_manager = MenuItemBuilder::with_id("cookie-manager", "Cookie Manager...")
                .accelerator("CmdOrCtrl+Shift+F3")
                .build(app)?;
            let save_multiple_to_collection = MenuItemBuilder::with_id(
                "save-multiple-to-collection",
                "Save All Unsaved Requests to Collection",
            )
            .build(app)?;

            let new_workspace = MenuItemBuilder::with_id("new-workspace", "New Workspace...")
                .accelerator("CmdOrCtrl+Shift+N")
                .build(app)?;
            let clone_workspace_from_git = MenuItemBuilder::with_id(
                "clone-workspace-from-git",
                "Create Workspace from Git...",
            )
            .accelerator("CmdOrCtrl+Shift+G")
            .build(app)?;
            // Novos itens adicionados:
            let import_workspace = MenuItemBuilder::with_id("import-workspace", "Import Workspace")
                .accelerator("CmdOrCtrl+Shift+I")
                .build(app)?;
            let next_workspace = MenuItemBuilder::with_id("next-workspace", "Next Workspace")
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

            let about_carteiro = MenuItemBuilder::with_id("about-carteiro", "About Carteiro")
                .accelerator("CmdOrCtrl+Shift+F2")
                .build(app)?;
            let release_notes = MenuItemBuilder::with_id("release-notes", "Release Notes")
                .accelerator("CmdOrCtrl+Shift+F4")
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
                    &MenuItemBuilder::with_id(
                        "import-external-requests",
                        "Import Requests from Another App...",
                    )
                    .build(app)?,
                    &MenuItemBuilder::with_id(
                        "export-external-requests",
                        "Export Requests to Another App...",
                    )
                    .build(app)?,
                    &import_openapi,
                    &export_openapi,
                    &save_request,
                    &save_multiple_requests,
                    &save_to_collection,
                    &save_multiple_to_collection,
                    &PredefinedMenuItem::separator(app)?,
                    &cookie_manager,
                    &about_carteiro,
                ])
                .build()?;

            let workspace_menu = SubmenuBuilder::with_id(app, "menu-workspace", "Workspace")
                .items(&[
                    &new_workspace,
                    &clone_workspace_from_git,
                    &import_workspace,
                    &MenuItemBuilder::with_id(
                        "import-external-workspace",
                        "Import Workspace from Another App...",
                    )
                    .build(app)?,
                    &MenuItemBuilder::with_id(
                        "export-external-workspace",
                        "Export Active Workspace to Another App...",
                    )
                    .build(app)?,
                    &SubmenuBuilder::with_id(
                        app,
                        "export-external-workspace-menu",
                        "Export Workspace to Another App...",
                    )
                    .build()?,
                    &next_workspace,
                    &previous_workspace,
                    &PredefinedMenuItem::separator(app)?,
                    &export_workspace,
                    &SubmenuBuilder::with_id(app, "export-workspace-menu", "Export Workspace...").build()?,
                    &PredefinedMenuItem::separator(app)?,
                    &delete_workspace,
                    &SubmenuBuilder::with_id(app, "delete-workspace-menu", "Delete Workspace...").build()?,
                ])
                .build()?;

            let env_add_variable = MenuItemBuilder::with_id("add-variable", "Add Variable...")
                .accelerator("CmdOrCtrl+Alt+V")
                .build(app)?;
            let env_export_active =
                MenuItemBuilder::with_id("export-active-environment", "Export Active Environment")
                    .accelerator("CmdOrCtrl+Alt+E")
                    .build(app)?;
            let env_export_external_active = MenuItemBuilder::with_id(
                "export-external-environment",
                "Export Active Environment to Another App...",
            )
            .build(app)?;
            let env_delete_active =
                MenuItemBuilder::with_id("delete-active-environment", "Delete Active Environment")
                    .accelerator("CmdOrCtrl+Alt+Backspace")
                    .build(app)?;
            let env_export_menu =
                SubmenuBuilder::with_id(app, "export-environment-menu", "Export Environment")
                    .build()?;
            let env_export_external_menu = SubmenuBuilder::with_id(
                app,
                "export-external-environment-menu",
                "Export Environment to Another App...",
            )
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
                            .accelerator("CmdOrCtrl+Alt+Shift+M")
                            .build(app)?,
                        &MenuItemBuilder::with_id(
                            "import-external-environment",
                            "Import Environment from Another App...",
                        )
                        .build(app)?,
                        &env_export_external_active,
                        &env_export_active,
                        &env_export_menu,
                        &env_export_external_menu,
                        &PredefinedMenuItem::separator(app)?,
                        &env_delete_active,
                        &env_delete_menu,
                    ])
                    .build()?;

            app.manage(EnvMenuState {
                export_menu: env_export_menu,
                export_external_menu: env_export_external_menu,
                delete_menu: env_delete_menu,
                export_active: env_export_active,
                export_external_active: env_export_external_active,
                delete_active: env_delete_active,
                add_variable: env_add_variable,
            });

            let flow_export_menu =
                SubmenuBuilder::with_id(app, "export-flow-menu", "Export Flow").build()?;
            let flow_export_external_menu = SubmenuBuilder::with_id(
                app,
                "export-external-flow-menu",
                "Export Flow to Another App...",
            )
            .build()?;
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
                    &MenuItemBuilder::with_id(
                        "import-external-flow",
                        "Import Flow from Another App...",
                    )
                    .build(app)?,
                    &flow_export_external_menu,
                    &PredefinedMenuItem::separator(app)?,
                    &flow_export_menu,
                    &flow_delete_menu,
                ])
                .build()?;
            app.manage(FlowMenuState {
                export_menu: flow_export_menu,
                export_external_menu: flow_export_external_menu,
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
            let view_full_screen_item = PredefinedMenuItem::fullscreen(app, None)?;
            let view_menu = SubmenuBuilder::with_id(app, "menu-view", "View")
                .items(&[
                    &view_full_screen_item,
                    &MenuItemBuilder::with_id("view-dev-tools", "Dev Tools").build(app)?,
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
                            &MenuItemBuilder::with_id(
                                "lang-en",
                                "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067} English",
                            )
                            .build(app)?,
                            &MenuItemBuilder::with_id("lang-pt-BR", "🇧🇷 Português (Brasil)")
                                .build(app)?,
                            &MenuItemBuilder::with_id("lang-es", "🇪🇸 Español").build(app)?,
                            &MenuItemBuilder::with_id("lang-fr", "🇫🇷 Français").build(app)?,
                            &MenuItemBuilder::with_id("lang-zh-CN", "🇨🇳 简体中文").build(app)?,
                            &MenuItemBuilder::with_id("lang-ja", "🇯🇵 日本語").build(app)?,
                            &MenuItemBuilder::with_id("lang-de", "🇩🇪 Deutsch").build(app)?,
                            &MenuItemBuilder::with_id("lang-it", "🇮🇹 Italiano").build(app)?,
                            &MenuItemBuilder::with_id("lang-nl", "🇳🇱 Nederlands").build(app)?,
                            &MenuItemBuilder::with_id("lang-ru", "🇷🇺 Русский").build(app)?,
                            &MenuItemBuilder::with_id("lang-ko", "🇰🇷 한국어").build(app)?,
                            &MenuItemBuilder::with_id("lang-zh-TW", "🇹🇼 繁體中文")
                                .build(app)?,
                            &MenuItemBuilder::with_id("lang-ar", "🇸🇦 العربية").build(app)?,
                            &MenuItemBuilder::with_id("lang-hi", "🇮🇳 हिन्दी").build(app)?,
                            &MenuItemBuilder::with_id("lang-tr", "🇹🇷 Türkçe").build(app)?,
                            &MenuItemBuilder::with_id("lang-pl", "🇵🇱 Polski").build(app)?,
                            &MenuItemBuilder::with_id("lang-uk", "🇺🇦 Українська").build(app)?,
                            &MenuItemBuilder::with_id("lang-sv", "🇸🇪 Svenska").build(app)?,
                            &MenuItemBuilder::with_id("lang-da", "🇩🇰 Dansk").build(app)?,
                            &MenuItemBuilder::with_id("lang-no", "🇳🇴 Norsk").build(app)?,
                            &MenuItemBuilder::with_id("lang-fi", "🇫🇮 Suomi").build(app)?,
                            &MenuItemBuilder::with_id("lang-cs", "🇨🇿 Čeština").build(app)?,
                            &MenuItemBuilder::with_id("lang-el", "🇬🇷 Ελληνικά").build(app)?,
                            &MenuItemBuilder::with_id("lang-ar-PS", "🇵🇸 العربية (فلسطين)")
                                .build(app)?,
                            &MenuItemBuilder::with_id("lang-id", "🇮🇩 Bahasa Indonesia")
                                .build(app)?,
                            &MenuItemBuilder::with_id("lang-th", "🇹🇭 ไทย").build(app)?,
                        ])
                        .build()?,
                ])
                .build()?;
            let documentation = MenuItemBuilder::with_id("open-documentation", "Documentation")
                .accelerator("CmdOrCtrl+Shift+F1")
                .build(app)?;
            let settings = MenuItemBuilder::with_id("open-settings", "Settings")
                .accelerator("CmdOrCtrl+Comma")
                .build(app)?;
            let window_menu = if uses_tauri_default_window_menu(std::env::consts::OS) {
                default_window_menu(app.handle())?
            } else {
                MenuItemKind::Submenu(
                    SubmenuBuilder::with_id(app, "menu-window", "Window")
                        .items(&[
                            &PredefinedMenuItem::minimize(app, None)?,
                            &PredefinedMenuItem::fullscreen(app, None)?,
                            &PredefinedMenuItem::close_window(app, None)?,
                        ])
                        .build()?,
                )
            };
            #[cfg(target_os = "macos")]
            let app_menu = SubmenuBuilder::new(app, "Carteiro")
                .items(&[
                    &about_carteiro,
                    &documentation,
                    &release_notes,
                    &PredefinedMenuItem::separator(app)?,
                    &settings,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::services(app, None)?,
                    &PredefinedMenuItem::hide(app, None)?,
                    &PredefinedMenuItem::hide_others(app, None)?,
                    &PredefinedMenuItem::show_all(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::quit(app, None)?,
                ])
                .build()?;

            #[cfg(not(target_os = "macos"))]
            let app_menu = SubmenuBuilder::new(app, "Carteiro")
                .items(&[
                    &about_carteiro,
                    &documentation,
                    &release_notes,
                    &PredefinedMenuItem::separator(app)?,
                    &settings,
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
            let menu = menu_builder.build()?;

            #[cfg(target_os = "linux")]
            drop(menu);

            #[cfg(not(target_os = "linux"))]
            app.set_menu(menu)?;

            app.on_menu_event(|app, event| {
                let id = event.id().as_ref();
                for (prefix, action) in [
                    ("export-workspace:", "export-workspace"),
                    ("export-external-workspace:", "export-external-workspace"),
                    ("delete-workspace:", "delete-workspace"),
                    ("export-env:", "export-environment"),
                    ("export-external-env:", "export-external-environment"),
                    ("delete-env:", "delete-environment"),
                    ("export-flow:", "export-flow"),
                    ("export-external-flow:", "export-external-flow"),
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
                    "import-openapi" => "native-menu:import-openapi",
                    "export-openapi-documentation" => "native-menu:export-openapi-documentation",
                    "import-external-requests" => "native-menu:import-external-requests",
                    "export-external-requests" => "native-menu:export-external-requests",
                    "import-external-workspace" => "native-menu:import-external-workspace",
                    "export-external-workspace" => "native-menu:export-external-workspace",
                    "import-external-environment" => "native-menu:import-external-environment",
                    "export-external-environment" => "native-menu:export-external-environment",
                    "import-external-flow" => "native-menu:import-external-flow",
                    "save-request" => "native-menu:save-request",
                    "save-multiple-requests" => "native-menu:save-multiple-requests",
                    "save-to-collection" => "native-menu:save-to-collection",
                    "save-multiple-to-collection" => "native-menu:save-multiple-to-collection",
                    "cookie-manager" => "native-menu:cookie-manager",
                    "open-documentation" => "native-menu:open-documentation",
                    "open-settings" => "native-menu:open-settings",
                    "new-workspace" => "native-menu:new-workspace",
                    "clone-workspace-from-git" => "native-menu:clone-workspace-from-git",
                    "import-workspace" => "native-menu:import-workspace", // Novo
                    "next-workspace" => "native-menu:next-workspace",
                    "previous-workspace" => "native-menu:previous-workspace",
                    "export-workspace" => "native-menu:export-workspace", // Novo
                    "delete-workspace" => "native-menu:delete-workspace",
                    "about-carteiro" => "native-menu:about-carteiro",
                    "release-notes" => "native-menu:release-notes",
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
                    "view-dev-tools" => "native-menu:toggle-dev-tools",
                    "lang-en" => "native-menu:language-en",
                    "lang-pt-BR" => "native-menu:language-pt-BR",
                    "lang-es" => "native-menu:language-es",
                    "lang-fr" => "native-menu:language-fr",
                    "lang-zh-CN" => "native-menu:language-zh-CN",
                    "lang-ja" => "native-menu:language-ja",
                    "lang-de" => "native-menu:language-de",
                    "lang-it" => "native-menu:language-it",
                    "lang-nl" => "native-menu:language-nl",
                    "lang-ru" => "native-menu:language-ru",
                    "lang-ko" => "native-menu:language-ko",
                    "lang-zh-TW" => "native-menu:language-zh-TW",
                    "lang-ar" => "native-menu:language-ar",
                    "lang-hi" => "native-menu:language-hi",
                    "lang-tr" => "native-menu:language-tr",
                    "lang-pl" => "native-menu:language-pl",
                    "lang-uk" => "native-menu:language-uk",
                    "lang-sv" => "native-menu:language-sv",
                    "lang-da" => "native-menu:language-da",
                    "lang-no" => "native-menu:language-no",
                    "lang-fi" => "native-menu:language-fi",
                    "lang-cs" => "native-menu:language-cs",
                    "lang-el" => "native-menu:language-el",
                    "lang-ar-PS" => "native-menu:language-ar-PS",
                    "lang-id" => "native-menu:language-id",
                    "lang-th" => "native-menu:language-th",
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
            resize_main_window,
            show_main_window,
            set_native_menu_shortcuts,
            clear_native_menu_shortcuts,
            sync_workspace_project,
            get_workspace_project_directory,
            git_workspace_command,
            git_workspace_status,
            git_workspace_file_diff,
            git_workspace_list_files,
            git_workspace_read_file,
            git_workspace_write_file,
            git_workspace_file_operation,
            git_workspace_rebind_project,
            git_clone_repository,
            git_clone_validation::git_validate_clone_destination,
            send_request,
            cancel_request,
            send_grpc_request,
            set_proxy_secret,
            delete_proxy_secret,
            get_secure_secret,
            set_secure_secret,
            delete_secure_secret,
            start_terminal_session,
            write_terminal_input,
            resize_terminal_session,
            close_terminal_session,
            get_memory_usage,
            get_cpu_usage,
            get_process_id,
            open_services_settings,
            hide_application,
            hide_other_applications,
            quit_application,
            update_delete_workspace_menu,
            update_environment_menus,
            update_workspace_menus,
            update_flow_menus,
            update_history_menu,
            set_native_menu_labels
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
