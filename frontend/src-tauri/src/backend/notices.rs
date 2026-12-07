use tauri::{command, AppHandle, Manager};

pub const NOTICES_RESOURCE: &str = "legal/THIRD_PARTY_NOTICES.html";
const NOTICES_WINDOW: &str = "notices";
const NOTICES_ROUTE: &str = "/notices";

#[command]
pub async fn open_third_party_notices(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(NOTICES_WINDOW) {
        return window.set_focus().map_err(|e| e.to_string());
    }
    tauri::WebviewWindowBuilder::new(
        &app,
        NOTICES_WINDOW,
        tauri::WebviewUrl::App(NOTICES_ROUTE.into()),
    )
    .title("Third-Party Notices")
    .inner_size(900.0, 700.0)
    .min_inner_size(500.0, 400.0)
    .build()
    .map(|_| ())
    .map_err(|e| e.to_string())
}

#[command]
pub async fn read_third_party_notices(app: AppHandle) -> Result<String, String> {
    let path = app
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join(NOTICES_RESOURCE);
    std::fs::read_to_string(&path).map_err(|e| format!("Could not read {}: {}", path.display(), e))
}

#[cfg(test)]
mod tests {
    use super::*;

    const TAURI_CONFIG: &str = include_str!("../../tauri.conf.json");
    const NOTICES: &str = include_str!("../../legal/THIRD_PARTY_NOTICES.html");
    const CAPABILITIES: &str = include_str!("../../capabilities/default.json");

    #[test]
    fn the_notices_file_is_bundled_at_the_path_the_app_reads() {
        let config: serde_json::Value = serde_json::from_str(TAURI_CONFIG).unwrap();
        let resources = config["bundle"]["resources"].as_object().unwrap();
        let destination = resources
            .get(NOTICES_RESOURCE)
            .and_then(|value| value.as_str());
        assert_eq!(destination, Some(NOTICES_RESOURCE));
    }

    #[test]
    fn the_notices_window_is_granted_the_default_capabilities() {
        let capabilities: serde_json::Value = serde_json::from_str(CAPABILITIES).unwrap();
        let windows = capabilities["windows"].as_array().unwrap();
        assert!(windows.iter().any(|window| window == NOTICES_WINDOW));
    }

    #[test]
    fn the_notices_carry_every_shipped_library() {
        for required in [
            "miniz",
            "pugixml",
            "nlohmann/json",
            "fast_float",
            "Mozilla Public License Version 2.0",
        ] {
            assert!(
                NOTICES.contains(required),
                "THIRD_PARTY_NOTICES.html is missing {required}"
            );
        }
    }
}
