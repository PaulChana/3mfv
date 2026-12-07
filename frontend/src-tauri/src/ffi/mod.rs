#[allow(clippy::module_inception)]
pub mod ffi;
pub mod scene;
pub mod thumbnail;

use std::ffi::{CStr, CString};
use std::os::raw::c_char;

pub fn backend_version() -> String {
    let version = unsafe { CStr::from_ptr(ffi::tmfv_version()) };
    version.to_string_lossy().into_owned()
}

pub(crate) fn take_string(value: *mut c_char) -> Option<String> {
    if value.is_null() {
        return None;
    }
    let text = unsafe { CStr::from_ptr(value) }
        .to_string_lossy()
        .into_owned();
    unsafe { ffi::tmfv_string_free(value) };
    Some(text)
}

pub(crate) fn c_string(value: &str) -> Result<CString, String> {
    CString::new(value).map_err(|_| format!("{value:?} contains a null character"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn backend_version_matches_the_app_version() {
        assert_eq!(backend_version(), env!("CARGO_PKG_VERSION"));
    }

    #[test]
    fn a_null_string_is_none() {
        assert_eq!(take_string(std::ptr::null_mut()), None);
    }
}
