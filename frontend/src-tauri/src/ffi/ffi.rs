use std::os::raw::c_char;

#[repr(C)]
pub struct tmfv_scene {
    _private: [u8; 0],
}

extern "C" {
    pub fn tmfv_version() -> *const c_char;
    pub fn tmfv_string_free(value: *mut c_char);

    pub fn tmfv_scene_load(path: *const c_char, error: *mut *mut c_char) -> *mut tmfv_scene;
    pub fn tmfv_scene_free(scene: *mut tmfv_scene);
    pub fn tmfv_scene_summary_json(scene: *const tmfv_scene) -> *const c_char;
    pub fn tmfv_scene_positions(scene: *const tmfv_scene, count: *mut usize) -> *const f32;
    pub fn tmfv_scene_indices(scene: *const tmfv_scene, count: *mut usize) -> *const u32;

    pub fn tmfv_thumbnail_png(
        path: *const c_char,
        plate: u32,
        size: u32,
        length: *mut usize,
        error: *mut *mut c_char,
    ) -> *mut u8;
    pub fn tmfv_buffer_free(buffer: *mut u8);
}
