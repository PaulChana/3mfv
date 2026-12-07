#![deny(warnings)]

mod backend;
mod ffi;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(backend::library::FolderWatcher::default())
        .manage(backend::thumbnails::ThumbnailState::default())
        .setup(|app| {
            let menu = backend::menu::build(app.handle())?;
            app.set_menu(menu)?;
            app.on_menu_event(|app, event| backend::menu::forward(app, event.id().as_ref()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            backend::version::backend_version,
            backend::contact::open_website,
            backend::contact::open_external_url,
            backend::notices::open_third_party_notices,
            backend::notices::read_third_party_notices,
            backend::file_manager::reveal_path,
            backend::file_manager::open_in_bambu_studio,
            backend::file_operations::rename_path,
            backend::file_operations::trash_path,
            backend::library::scan_folder,
            backend::library::watch_folder,
            backend::library::unwatch_folder,
            backend::model::load_model,
            backend::thumbnails::get_thumbnail,
        ])
        .run(tauri::generate_context!())
        .expect("error while running 3mfv");
}
