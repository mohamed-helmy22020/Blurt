use blurt_core::FilePlatform;
use blurt_core::Platform;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::Manager;
use tauri::Emitter;

fn show_main(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn show_capture(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("capture") {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn hide_capture(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("capture") {
        let _ = w.hide();
    }
    // Best-effort focus restoration: hiding the capture window returns focus to the
    // previously focused OS window on most Linux compositors. There is no universal
    // cross-desktop API in Tauri v2 to explicitly focus another application.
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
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
            write_file
        ])
        .setup(|app| {
            // Tray
            let open_item = MenuItem::with_id(app, "open", "Open Blurt", true, None::<&str>)?;
            let new_item = MenuItem::with_id(app, "new", "New thought", true, None::<&str>)?;
            let settings_item = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &new_item, &settings_item, &quit_item])?;
            let _tray = TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main(app),
                    "new" => show_capture(app),
                    "settings" => {
                        show_main(app);
                        let _ = app.emit("open-settings", ());
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app)?;

            // Global shortcut
            use tauri_plugin_global_shortcut::ShortcutState;
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            app.global_shortcut().on_shortcut("Super+Shift+Space", |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    show_capture(app);
                }
            })?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
