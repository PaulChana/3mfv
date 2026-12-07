use tauri::menu::{Menu, MenuBuilder, MenuItemBuilder, SubmenuBuilder};
use tauri::{AppHandle, Emitter, Runtime};

pub const MENU_EVENT: &str = "menu";
pub const OPEN_FOLDER: &str = "open-folder";
pub const SHOW_SETTINGS: &str = "show-settings";
pub const SHOW_ABOUT: &str = "show-about";

pub fn forwarded_action(id: &str) -> Option<&'static str> {
    match id {
        OPEN_FOLDER => Some(OPEN_FOLDER),
        SHOW_SETTINGS => Some(SHOW_SETTINGS),
        SHOW_ABOUT => Some(SHOW_ABOUT),
        _ => None,
    }
}

pub fn build<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let open = MenuItemBuilder::with_id(OPEN_FOLDER, "Open Folder…")
        .accelerator("CmdOrCtrl+O")
        .build(app)?;
    let settings = MenuItemBuilder::with_id(SHOW_SETTINGS, "Settings…")
        .accelerator("CmdOrCtrl+,")
        .build(app)?;

    let about = MenuItemBuilder::with_id(SHOW_ABOUT, "About 3mfv").build(app)?;

    let app_menu = SubmenuBuilder::new(app, "3mfv")
        .item(&about)
        .separator()
        .item(&settings)
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .quit()
        .build()?;
    let file = SubmenuBuilder::new(app, "File").item(&open).build()?;
    let edit = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;
    let window = SubmenuBuilder::new(app, "Window")
        .minimize()
        .maximize()
        .separator()
        .close_window()
        .build()?;

    MenuBuilder::new(app)
        .items(&[&app_menu, &file, &edit, &window])
        .build()
}

pub fn forward<R: Runtime>(app: &AppHandle<R>, id: &str) {
    if let Some(action) = forwarded_action(id) {
        let _ = app.emit(MENU_EVENT, action);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn open_folder_settings_and_about_are_forwarded_to_the_frontend() {
        assert_eq!(forwarded_action("open-folder"), Some("open-folder"));
        assert_eq!(forwarded_action("show-settings"), Some("show-settings"));
        assert_eq!(forwarded_action("show-about"), Some("show-about"));
    }

    #[test]
    fn other_menu_items_are_left_alone() {
        assert_eq!(forwarded_action("quit"), None);
    }
}
