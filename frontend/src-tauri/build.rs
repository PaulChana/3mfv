use std::env;
use std::path::{Path, PathBuf};

fn is_debug_profile() -> bool {
    env::var("PROFILE").as_deref() == Ok("debug")
}

fn cpp_build_dir(project_root: &Path) -> PathBuf {
    println!("cargo:rerun-if-env-changed=THREEMFV_CPP_BUILD");
    let build_type = env::var("THREEMFV_CPP_BUILD").unwrap_or_else(|_| {
        if is_debug_profile() {
            "Debug".to_string()
        } else {
            "Release".to_string()
        }
    });
    project_root
        .join("cmake")
        .join("generated")
        .join("build")
        .join(build_type)
}

const STATIC_LIBRARIES: [&str; 3] = ["3mfv-lib", "miniz", "pugixml"];

fn link_static_libraries(build_dir: &Path) {
    let library = build_dir.join("lib3mfv-lib.a");
    if !library.exists() {
        panic!(
            "{} was not found. Build the C++ library first with `just build` or `npm run tauri:cmake:debug`.",
            library.display()
        );
    }
    println!("cargo:rerun-if-changed={}", library.display());
    println!("cargo:rustc-link-search=native={}", build_dir.display());
    for name in STATIC_LIBRARIES {
        println!("cargo:rustc-link-lib=static={name}");
    }
}

fn link_system_libraries() {
    println!("cargo:rustc-link-lib=c++");
    for framework in ["CoreFoundation", "Foundation"] {
        println!("cargo:rustc-link-lib=framework={framework}");
    }
}

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let project_root = manifest_dir.join("..").join("..");

    link_static_libraries(&cpp_build_dir(&project_root));
    link_system_libraries();

    println!("cargo:rerun-if-changed=build.rs");
    tauri_build::build()
}
