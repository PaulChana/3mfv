#[tauri::command]
pub fn backend_version() -> String {
    crate::ffi::backend_version()
}
