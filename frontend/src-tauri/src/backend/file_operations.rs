use std::fs;
use std::path::{Path, PathBuf};

fn check_name(name: &str) -> Result<(), String> {
    if name.is_empty() || name == "." || name == ".." || name.contains(['/', ':', '\0']) {
        return Err("invalid-name".into());
    }
    Ok(())
}

fn is_case_only_change(from: &Path, to: &Path) -> bool {
    from.to_string_lossy().to_lowercase() == to.to_string_lossy().to_lowercase()
}

pub fn rename(from: &Path, new_name: &str) -> Result<PathBuf, String> {
    let new_name = new_name.trim();
    check_name(new_name)?;
    if !from.exists() {
        return Err("missing".into());
    }
    let parent = from.parent().ok_or("invalid-name")?;
    let to = parent.join(new_name);
    if to == from {
        return Ok(to);
    }
    if to.exists() && !is_case_only_change(from, &to) {
        return Err("exists".into());
    }
    fs::rename(from, &to).map_err(|e| e.to_string())?;
    Ok(to)
}

#[tauri::command]
pub async fn rename_path(path: String, new_name: String) -> Result<String, String> {
    rename(Path::new(&path), &new_name).map(|to| to.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn trash_path(path: String) -> Result<(), String> {
    if !Path::new(&path).exists() {
        return Err("missing".into());
    }
    trash::delete(&path).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder_with(names: &[&str]) -> tempfile::TempDir {
        let folder = tempfile::tempdir().unwrap();
        for name in names {
            fs::write(folder.path().join(name), "x").unwrap();
        }
        folder
    }

    #[test]
    fn renames_a_file_beside_itself() {
        let folder = folder_with(&["a.3mf"]);
        let to = rename(&folder.path().join("a.3mf"), "  b.3mf ").unwrap();
        assert_eq!(to, folder.path().join("b.3mf"));
        assert!(to.exists());
        assert!(!folder.path().join("a.3mf").exists());
    }

    #[test]
    fn refuses_names_that_are_empty_or_contain_separators() {
        let folder = folder_with(&["a.3mf"]);
        let from = folder.path().join("a.3mf");
        for name in ["", " ", ".", "..", "x/y.3mf", "x:y.3mf"] {
            assert_eq!(rename(&from, name).unwrap_err(), "invalid-name");
        }
        assert!(from.exists());
    }

    #[test]
    fn refuses_to_overwrite_but_allows_case_changes() {
        let folder = folder_with(&["a.3mf", "b.3mf"]);
        let from = folder.path().join("a.3mf");
        assert_eq!(rename(&from, "b.3mf").unwrap_err(), "exists");
        let to = rename(&from, "A.3mf").unwrap();
        assert_eq!(to.file_name().unwrap(), "A.3mf");
        assert!(fs::read_dir(folder.path())
            .unwrap()
            .any(|entry| entry.unwrap().file_name() == "A.3mf"));
    }

    #[test]
    fn reports_missing_items() {
        let folder = folder_with(&[]);
        assert_eq!(
            rename(&folder.path().join("gone.3mf"), "x.3mf").unwrap_err(),
            "missing"
        );
        let missing = folder
            .path()
            .join("gone.3mf")
            .to_string_lossy()
            .into_owned();
        assert_eq!(
            tauri::async_runtime::block_on(trash_path(missing)).unwrap_err(),
            "missing"
        );
    }
}
