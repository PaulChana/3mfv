use std::path::Path;
use std::process::Command;

pub fn open_folder(directory: &Path) -> Result<(), String> {
    Command::new("open")
        .arg(directory)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not open {}: {}", directory.display(), e))
}

pub fn reveal_file(path: &Path) -> Result<(), String> {
    Command::new("open")
        .arg("-R")
        .arg(path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not show {}: {}", path.display(), e))
}

#[tauri::command]
pub fn reveal_path(path: String) -> Result<(), String> {
    let path = std::path::PathBuf::from(path);
    if path.is_dir() {
        open_folder(&path)
    } else {
        reveal_file(&path)
    }
}

const BAMBU_STUDIO: &str = "com.bambulab.bambu-studio";

fn open_with_bundle_command(bundle_id: &str, path: &Path) -> Command {
    let mut command = Command::new("open");
    command.arg("-b").arg(bundle_id).arg(path);
    command
}

#[tauri::command]
pub async fn open_in_bambu_studio(path: String) -> Result<(), String> {
    let path = std::path::PathBuf::from(path);
    if !path.exists() {
        return Err("missing".into());
    }
    let output = open_with_bundle_command(BAMBU_STUDIO, &path)
        .output()
        .map_err(|e| e.to_string())?;
    if output.status.success() {
        Ok(())
    } else {
        Err("bambu-missing".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_files_with_bambu_studio_by_bundle_identifier() {
        let command = open_with_bundle_command(BAMBU_STUDIO, Path::new("/prints/a b.3mf"));
        let args: Vec<_> = command.get_args().collect();
        assert_eq!(command.get_program(), "open");
        assert_eq!(args, ["-b", "com.bambulab.bambu-studio", "/prints/a b.3mf"]);
    }

    #[test]
    fn a_missing_file_is_reported() {
        let result =
            tauri::async_runtime::block_on(open_in_bambu_studio("/no/such/file.3mf".into()));
        assert_eq!(result.unwrap_err(), "missing");
    }
}
