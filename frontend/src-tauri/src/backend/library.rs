use notify_debouncer_mini::notify::{RecommendedWatcher, RecursiveMode};
use notify_debouncer_mini::{new_debouncer, DebounceEventResult, Debouncer};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};

pub const FOLDER_CHANGED_EVENT: &str = "folder-changed";

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LibraryNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub file_count: u32,
    pub size: u64,
    pub modified: u64,
    pub children: Vec<LibraryNode>,
}

#[derive(Default)]
pub struct FolderWatcher(Mutex<Option<Debouncer<RecommendedWatcher>>>);

fn is_hidden(name: &str) -> bool {
    name.starts_with('.')
}

fn is_3mf(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("3mf"))
}

fn modified_millis(meta: &fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn display_name(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

fn file_node(path: &Path, meta: &fs::Metadata) -> LibraryNode {
    LibraryNode {
        name: display_name(path),
        path: path.to_string_lossy().into_owned(),
        is_dir: false,
        file_count: 1,
        size: meta.len(),
        modified: modified_millis(meta),
        children: Vec::new(),
    }
}

fn sort_key(node: &LibraryNode) -> (bool, String) {
    (!node.is_dir, node.name.to_lowercase())
}

fn scan_directory(dir: &Path) -> Result<LibraryNode, std::io::Error> {
    let mut children = Vec::new();
    for entry in fs::read_dir(dir)?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if is_hidden(&name) {
            continue;
        }
        let path = entry.path();
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_dir() {
            if let Ok(folder) = scan_directory(&path) {
                if folder.file_count > 0 {
                    children.push(folder);
                }
            }
        } else if is_3mf(&path) {
            if let Ok(meta) = fs::metadata(&path) {
                if meta.is_file() {
                    children.push(file_node(&path, &meta));
                }
            }
        }
    }
    children.sort_by_key(sort_key);
    let meta = fs::metadata(dir)?;
    Ok(LibraryNode {
        name: display_name(dir),
        path: dir.to_string_lossy().into_owned(),
        is_dir: true,
        file_count: children.iter().map(|c| c.file_count).sum(),
        size: children.iter().map(|c| c.size).sum(),
        modified: modified_millis(&meta),
        children,
    })
}

pub fn scan(root: &Path) -> Result<LibraryNode, String> {
    scan_directory(root).map_err(|e| format!("Could not read {}: {}", root.display(), e))
}

#[tauri::command]
pub async fn scan_folder(path: String) -> Result<LibraryNode, String> {
    tauri::async_runtime::spawn_blocking(move || scan(Path::new(&path)))
        .await
        .map_err(|e| e.to_string())?
}

fn is_relevant_change(path: &Path) -> bool {
    !path
        .components()
        .any(|c| is_hidden(&c.as_os_str().to_string_lossy()))
}

#[tauri::command]
pub fn watch_folder(
    app: AppHandle,
    watcher: State<'_, FolderWatcher>,
    path: String,
) -> Result<(), String> {
    let mut slot = watcher.0.lock().map_err(|e| e.to_string())?;
    *slot = None;
    let root = PathBuf::from(&path);
    let mut debouncer = new_debouncer(
        Duration::from_millis(400),
        move |result: DebounceEventResult| {
            let Ok(events) = result else { return };
            if events.iter().any(|e| is_relevant_change(&e.path)) {
                let _ = app.emit(FOLDER_CHANGED_EVENT, ());
            }
        },
    )
    .map_err(|e| e.to_string())?;
    debouncer
        .watcher()
        .watch(&root, RecursiveMode::Recursive)
        .map_err(|e| format!("Could not watch {path}: {e}"))?;
    *slot = Some(debouncer);
    Ok(())
}

#[tauri::command]
pub fn unwatch_folder(watcher: State<'_, FolderWatcher>) -> Result<(), String> {
    *watcher.0.lock().map_err(|e| e.to_string())? = None;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn touch(path: &Path) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, b"model").unwrap();
    }

    fn names(node: &LibraryNode) -> Vec<&str> {
        node.children.iter().map(|c| c.name.as_str()).collect()
    }

    #[test]
    fn lists_3mf_files_in_every_subfolder() {
        let dir = tempfile::tempdir().unwrap();
        touch(&dir.path().join("benchy.3mf"));
        touch(&dir.path().join("Brackets/left.3mf"));
        touch(&dir.path().join("Brackets/Small/tiny.3MF"));

        let tree = scan(dir.path()).unwrap();

        assert_eq!(tree.file_count, 3);
        assert_eq!(names(&tree), ["Brackets", "benchy.3mf"]);
        let brackets = &tree.children[0];
        assert_eq!(names(brackets), ["Small", "left.3mf"]);
        assert_eq!(names(&brackets.children[0]), ["tiny.3MF"]);
    }

    #[test]
    fn leaves_out_folders_without_3mf_files() {
        let dir = tempfile::tempdir().unwrap();
        touch(&dir.path().join("Photos/print.jpg"));
        touch(&dir.path().join("Empty/Deeper/notes.txt"));
        touch(&dir.path().join("Parts/gear.3mf"));

        let tree = scan(dir.path()).unwrap();

        assert_eq!(names(&tree), ["Parts"]);
    }

    #[test]
    fn ignores_hidden_files_and_folders() {
        let dir = tempfile::tempdir().unwrap();
        touch(&dir.path().join(".cache/old.3mf"));
        touch(&dir.path().join(".hidden.3mf"));
        touch(&dir.path().join("shown.3mf"));

        let tree = scan(dir.path()).unwrap();

        assert_eq!(names(&tree), ["shown.3mf"]);
    }

    #[test]
    fn sorts_folders_first_then_names_ignoring_case() {
        let dir = tempfile::tempdir().unwrap();
        touch(&dir.path().join("b.3mf"));
        touch(&dir.path().join("A.3mf"));
        touch(&dir.path().join("zeta/x.3mf"));
        touch(&dir.path().join("Alpha/y.3mf"));

        let tree = scan(dir.path()).unwrap();

        assert_eq!(names(&tree), ["Alpha", "zeta", "A.3mf", "b.3mf"]);
    }

    #[test]
    fn records_the_file_size() {
        let dir = tempfile::tempdir().unwrap();
        touch(&dir.path().join("part.3mf"));

        let tree = scan(dir.path()).unwrap();

        assert_eq!(tree.children[0].size, 5);
        assert!(tree.children[0].modified > 0);
    }

    #[test]
    fn a_missing_folder_is_an_error() {
        let dir = tempfile::tempdir().unwrap();

        assert!(scan(&dir.path().join("gone")).is_err());
    }

    #[test]
    fn changes_inside_hidden_folders_are_ignored() {
        assert!(!is_relevant_change(Path::new("/prints/.git/index")));
        assert!(is_relevant_change(Path::new("/prints/parts/gear.3mf")));
    }
}
