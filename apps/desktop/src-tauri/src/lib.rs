use blurt_core::FilePlatform;
use blurt_core::Platform;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::Manager;
use tauri::Emitter;

static ALLOW_EXIT: AtomicBool = AtomicBool::new(false);

fn show_main(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn show_capture(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("capture") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_always_on_top(true);
        let _ = w.set_focus();
    }
    let _ = app.emit("capture-shown", ());
}

fn hide_capture(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("capture") {
        let _ = w.hide();
    }
    // Best-effort focus restoration: hiding the capture window returns focus to the
    // previously focused OS window on most Linux compositors. There is no universal
    // cross-desktop API in Tauri v2 to explicitly focus another application.
}

fn shortcut_config_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.join("blurt").join("shortcut.txt"))
}

fn read_shortcut(app: &tauri::AppHandle) -> String {
    shortcut_config_path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Super+Shift+Space".to_string())
}

fn write_shortcut(app: &tauri::AppHandle, shortcut: &str) -> Result<(), String> {
    let path = shortcut_config_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    std::fs::write(path, shortcut).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_secret(service: String, account: String) -> Option<String> {
    FilePlatform::new().get_secret(&service, &account)
}

#[tauri::command]
fn set_secret(service: String, account: String, value: String) -> Result<(), String> {
    FilePlatform::new().set_secret(&service, &account, &value)
}

#[tauri::command]
fn show_capture_window(app: tauri::AppHandle) {
    show_capture(&app);
}

#[tauri::command]
fn hide_capture_window(app: tauri::AppHandle) {
    hide_capture(&app);
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn autostart_enabled(app: tauri::AppHandle) -> bool {
    use tauri_plugin_autostart::ManagerExt;
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn autostart_set(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    use tauri_plugin_autostart::ManagerExt;
    if enabled {
        app.autolaunch().enable().map_err(|e| e.to_string())
    } else {
        app.autolaunch().disable().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn get_global_shortcut(app: tauri::AppHandle) -> String {
    read_shortcut(&app)
}

#[tauri::command]
fn set_global_shortcut(app: tauri::AppHandle, shortcut: String) -> Result<(), String> {
    use tauri_plugin_global_shortcut::GlobalShortcutExt;
    use tauri_plugin_global_shortcut::ShortcutState;
    let shortcut = shortcut.trim().to_string();
    if shortcut.is_empty() {
        return Err("Shortcut cannot be empty".to_string());
    }
    let old = read_shortcut(&app);
    if old == shortcut {
        return Ok(());
    }
    app.global_shortcut()
        .on_shortcut(shortcut.as_str(), |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                show_capture(app);
            }
        })
        .map_err(|e| e.to_string())?;
    let _ = app.global_shortcut().unregister(old.as_str());
    write_shortcut(&app, &shortcut)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if args.iter().any(|a| a == "--capture" || a == "capture") {
                show_capture(app);
            } else {
                show_main(app);
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_secret,
            set_secret,
            show_capture_window,
            hide_capture_window,
            autostart_enabled,
            autostart_set,
            write_file,
            get_global_shortcut,
            set_global_shortcut
        ])
        .setup(|app| {
            // Tray
            let open_item = MenuItem::with_id(app, "open", "Open Blurt", true, None::<&str>)?;
            let new_item = MenuItem::with_id(app, "new", "New thought", true, None::<&str>)?;
            let settings_item = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &new_item, &settings_item, &quit_item])?;
            // Without an explicit icon, Linux AppIndicators render a generic three-dots
            // placeholder in the panel instead of the app icon.
            let mut tray_builder = TrayIconBuilder::new();
            if let Some(icon) = app.handle().default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let tray = tray_builder
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main(app),
                    "new" => show_capture(app),
                    "settings" => {
                        show_main(app);
                        let _ = app.emit("open-settings", ());
                    }
                    "quit" => {
                        ALLOW_EXIT.store(true, Ordering::SeqCst);
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app)?;
            std::mem::forget(tray);

            // Global shortcut - may fail on Wayland where global hotkeys are restricted.
            use tauri_plugin_global_shortcut::ShortcutState;
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            let shortcut = read_shortcut(app.handle());
            if let Err(e) = app.global_shortcut().on_shortcut(shortcut.as_str(), |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    show_capture(app);
                }
            }) {
                eprintln!("global shortcut registration failed: {e}");
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if !ALLOW_EXIT.load(Ordering::SeqCst) {
                    let label = window.label();
                    if label == "main" || label == "capture" {
                        let _ = window.hide();
                        api.prevent_close();
                    }
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|_app_handle, event| {
            if let tauri::RunEvent::ExitRequested { api, .. } = event {
                if !ALLOW_EXIT.load(Ordering::SeqCst) {
                    api.prevent_exit();
                }
            }
        });
}
