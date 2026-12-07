use crate::ffi::scene::Scene;
use tauri::ipc::Response;

#[tauri::command]
pub async fn load_model(path: String) -> Result<Response, String> {
    tauri::async_runtime::spawn_blocking(move || Scene::load(&path).map(|scene| scene.packed()))
        .await
        .map_err(|e| e.to_string())?
        .map(Response::new)
}
