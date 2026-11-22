use blurt_core::FilePlatform;
use blurt_core::Platform;

#[tauri::command]
fn get_secret(service: String, account: String) -> Option<String> {
    FilePlatform::new().get_secret(&service, &account)
}

#[tauri::command]
fn set_secret(service: String, account: String, value: String) -> Result<(), String> {
    FilePlatform::new().set_secret(&service, &account, &value)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_secret, set_secret])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
