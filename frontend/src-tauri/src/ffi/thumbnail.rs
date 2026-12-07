use super::ffi;
use super::{c_string, take_string};
use std::ptr;

pub fn thumbnail_png(path: &str, plate: u32, size: u32) -> Result<Vec<u8>, String> {
    let path = c_string(path)?;
    let mut length = 0;
    let mut error = ptr::null_mut();
    let buffer =
        unsafe { ffi::tmfv_thumbnail_png(path.as_ptr(), plate, size, &mut length, &mut error) };
    if buffer.is_null() {
        return Err(
            take_string(error).unwrap_or_else(|| "The thumbnail could not be made".to_string())
        );
    }
    let bytes = unsafe { std::slice::from_raw_parts(buffer, length) }.to_vec();
    unsafe { ffi::tmfv_buffer_free(buffer) };
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_file_has_no_thumbnail() {
        assert!(thumbnail_png("/no/such/file.3mf", 0, 64).is_err());
    }
}
