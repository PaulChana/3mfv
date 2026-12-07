use crate::ffi::thumbnail::thumbnail_png;
use std::path::{Path, PathBuf};
use tauri::ipc::Response;
use tauri::{AppHandle, Manager, State};
use tokio::sync::Semaphore;

pub const THUMBNAIL_SIZE: u32 = 256;
const CACHE_VERSION: u32 = 1;

pub struct ThumbnailState {
    renders: Semaphore,
}

impl Default for ThumbnailState {
    fn default() -> Self {
        let workers = std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(4)
            .clamp(2, 6);
        Self {
            renders: Semaphore::new(workers),
        }
    }
}

fn fnv1a(text: &str) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in text.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

pub fn cache_file_name(path: &str, plate: u32, modified: u64, size: u32) -> String {
    format!(
        "{:016x}-p{plate}-m{modified}-s{size}-v{CACHE_VERSION}.png",
        fnv1a(path)
    )
}

fn cache_directory(app: &AppHandle) -> Option<PathBuf> {
    let directory = app.path().app_cache_dir().ok()?.join("thumbnails");
    std::fs::create_dir_all(&directory).ok()?;
    Some(directory)
}

fn read_cached(file: &Path) -> Option<Vec<u8>> {
    std::fs::read(file).ok().filter(|bytes| !bytes.is_empty())
}

fn write_cached(file: &Path, bytes: &[u8]) {
    let partial = file.with_extension("part");
    if std::fs::write(&partial, bytes).is_ok() {
        let _ = std::fs::rename(&partial, file);
    }
}

#[tauri::command]
pub async fn get_thumbnail(
    app: AppHandle,
    state: State<'_, ThumbnailState>,
    path: String,
    plate: u32,
    modified: u64,
) -> Result<Response, String> {
    let cached = cache_directory(&app)
        .map(|directory| directory.join(cache_file_name(&path, plate, modified, THUMBNAIL_SIZE)));
    if let Some(bytes) = cached.as_deref().and_then(read_cached) {
        return Ok(Response::new(bytes));
    }
    let _permit = state.renders.acquire().await.map_err(|e| e.to_string())?;
    let bytes = tauri::async_runtime::spawn_blocking(move || {
        let bytes = thumbnail_png(&path, plate, THUMBNAIL_SIZE)?;
        if let Some(file) = cached {
            write_cached(&file, &bytes);
        }
        Ok::<_, String>(bytes)
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(Response::new(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cache_names_change_with_the_file_version() {
        let first = cache_file_name("/prints/a.3mf", 0, 1, 256);
        assert_eq!(first, cache_file_name("/prints/a.3mf", 0, 1, 256));
        assert_ne!(first, cache_file_name("/prints/a.3mf", 0, 2, 256));
        assert_ne!(first, cache_file_name("/prints/a.3mf", 1, 1, 256));
        assert_ne!(first, cache_file_name("/prints/b.3mf", 0, 1, 256));
    }

    #[test]
    fn cached_files_are_written_whole() {
        let directory = tempfile::tempdir().unwrap();
        let file = directory.path().join("thumb.png");

        write_cached(&file, b"png");

        assert_eq!(read_cached(&file).as_deref(), Some(&b"png"[..]));
        assert!(!directory.path().join("thumb.part").exists());
    }
}
