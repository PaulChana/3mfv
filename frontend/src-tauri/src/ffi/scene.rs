use super::ffi;
use super::{c_string, take_string};
use std::ffi::CStr;
use std::ptr;

pub struct Scene(*mut ffi::tmfv_scene);

unsafe impl Send for Scene {}

impl Scene {
    pub fn load(path: &str) -> Result<Scene, String> {
        let path = c_string(path)?;
        let mut error = ptr::null_mut();
        let scene = unsafe { ffi::tmfv_scene_load(path.as_ptr(), &mut error) };
        if scene.is_null() {
            return Err(
                take_string(error).unwrap_or_else(|| "The 3MF file could not be read".to_string())
            );
        }
        Ok(Scene(scene))
    }

    pub fn summary_json(&self) -> &str {
        let summary = unsafe { ffi::tmfv_scene_summary_json(self.0) };
        if summary.is_null() {
            return "{}";
        }
        unsafe { CStr::from_ptr(summary) }.to_str().unwrap_or("{}")
    }

    pub fn positions(&self) -> &[f32] {
        let mut count = 0;
        let data = unsafe { ffi::tmfv_scene_positions(self.0, &mut count) };
        if data.is_null() || count == 0 {
            return &[];
        }
        unsafe { std::slice::from_raw_parts(data, count) }
    }

    pub fn indices(&self) -> &[u32] {
        let mut count = 0;
        let data = unsafe { ffi::tmfv_scene_indices(self.0, &mut count) };
        if data.is_null() || count == 0 {
            return &[];
        }
        unsafe { std::slice::from_raw_parts(data, count) }
    }
}

impl Drop for Scene {
    fn drop(&mut self) {
        unsafe { ffi::tmfv_scene_free(self.0) };
    }
}

const HEADER_SIZE: usize = 16;

fn padded(length: usize) -> usize {
    length.div_ceil(4) * 4
}

pub fn pack(summary: &str, positions: &[f32], indices: &[u32]) -> Vec<u8> {
    let summary_size = padded(summary.len());
    let mut bytes =
        Vec::with_capacity(HEADER_SIZE + summary_size + positions.len() * 4 + indices.len() * 4);
    for value in [
        summary.len() as u32,
        positions.len() as u32,
        indices.len() as u32,
        0,
    ] {
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    bytes.extend_from_slice(summary.as_bytes());
    bytes.resize(HEADER_SIZE + summary_size, b' ');
    for value in positions {
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    for value in indices {
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    bytes
}

impl Scene {
    pub fn packed(&self) -> Vec<u8> {
        pack(self.summary_json(), self.positions(), self.indices())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn word(bytes: &[u8], index: usize) -> u32 {
        u32::from_le_bytes(bytes[index * 4..index * 4 + 4].try_into().unwrap())
    }

    #[test]
    fn packs_the_summary_then_aligned_buffers() {
        let bytes = pack("{\"a\":1}", &[1.0, 2.0, 3.0], &[0, 1, 2]);

        assert_eq!(word(&bytes, 0), 7);
        assert_eq!(word(&bytes, 1), 3);
        assert_eq!(word(&bytes, 2), 3);
        assert_eq!(&bytes[16..23], b"{\"a\":1}");
        assert_eq!(bytes.len(), 16 + 8 + 12 + 12);
        assert_eq!(f32::from_le_bytes(bytes[24..28].try_into().unwrap()), 1.0);
        assert_eq!(word(&bytes, 10), 1);
    }

    #[test]
    fn a_missing_file_is_an_error() {
        let error = Scene::load("/no/such/file.3mf").err().expect("an error");
        assert!(error.contains("3MF"), "{error}");
    }
}
