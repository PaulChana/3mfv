# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

3mfv is a desktop viewer for folders of 3MF files. The user chooses a folder; 3mfv scans it recursively, shows its folders and 3MF files in a sidebar tree with a rendered thumbnail beside each file, and shows the plates of the selected file in a 3D view the user can rotate. `PLAN.md` holds the plan and the order the work is done in.

It uses the same three-layer architecture, settings, theming and conventions as Divider (`/Users/paulchana/Development/divider`). The sidebar tree follows flac-tools (`/Users/paulchana/Development/flac-tools/app/src/lib/Sidebar.svelte` and `TreeItem.svelte`). Code is copied from those projects, never shared.

It targets macOS only.

## Naming

The product, window, bundle, binary and CMake library are `3mfv`. Rust packages and C identifiers cannot start with a digit, so the Cargo package is `threemfv` (its binary is `3mfv`), the C++ namespace is `threemfv`, CMake functions and options use `threemfv_` / `THREEMFV_`, and the C API prefix is `tmfv_`.

## Build Commands

```bash
just generate            # Configure CMake (Debug)
just build               # Build the C++ library
just test-cpp            # Build and run the C++ tests
just test-rust           # Build the C++ library, then run cargo test
just test-frontend       # Vitest unit and component tests
just test                # Every test suite
just lint                # Prettier, ESLint, rustfmt and clippy
just run                 # Build the C++ library and run the app in dev mode
just run-release         # The same in release mode
just bundle              # Release build and app bundle signed with the Developer ID, with the Quick Look extensions in PlugIns/
just build-quicklook     # Build the Quick Look thumbnail and preview extensions
just release             # Signed bundle, then the app and DMG notarised and stapled (Apple credentials from the tonepath-apple-notary keychain entry and the tonepath-notary notarytool profile)
just notary-check        # Check the Developer ID certificate and the notarisation credentials
just install-app         # Bundle, copy to /Applications and register the extensions
just test-samples <dir>  # Load every 3MF file in a folder with the C++ parser
```

The Rust crate links `cmake/generated/build/<Debug|Release>/lib3mfv-lib.a`, so the C++ library must be built before `cargo` runs. `npm run tauri` does this for you. Set `THREEMFV_CPP_BUILD=Release` to link the release library into a debug Rust build.

The dev server runs on port 5175, beside Tonepath (5173) and Divider (5174).

VSCode has `Run 3mfv (Debug)` and `Run 3mfv (Release)` (dev server with hot reload), `Debug 3mfv` and `Debug 3mfv (Release)` (CodeLLDB on the built binary, stepping through Rust and C++), and `Debug C++ tests`.

## Architecture

```
Svelte UI → Tauri commands → Rust FFI → C++ library (3mfv-lib)
```

1. **C++ Core Library** (`source/threemfv/`):
   - `archive/` - `zip_archive` over miniz
   - `model/` - `model_reader` (core spec, Production extension `p:path` files, units, `basematerials` and `colorgroup` colours), `geometry` (3MF 3×4 transforms, bounds), `number_parsing` (fast_float, never locale dependent)
   - `plates/` - `plate_layout`: Bambu Studio and Orca plates from `Metadata/model_settings.config`, bed and filament colours from `Metadata/project_settings.config`, PrusaSlicer's bed from `Metadata/Slic3r_PE.config`, otherwise one plate. Bambu lays plates out in a grid `ceil(sqrt(count))` wide with a gap of a fifth of the bed between them
   - `scene/` - `load_scene` packs a file into a JSON summary (plates, items, parts with colours and buffer offsets) and flat position and index buffers
   - `thumbnails/` - the file's own picture (`Metadata/plate_N.png`, then the package thumbnail, then `Metadata/thumbnail.png`), otherwise an isometric render from the software `rasteriser`, encoded as PNG by miniz
2. **Rust FFI Bridge** (`frontend/src-tauri/src/ffi/`) - safe wrappers around the C API; raw declarations live in `ffi/ffi.rs`
3. **Tauri commands** (`frontend/src-tauri/src/backend/`) - one module per area, registered in `main.rs`:
   - `menu.rs` - the native menu; emits a `menu` event with `open-folder` or `show-settings`
   - `library.rs` - `scan_folder` (recursive; hidden entries skipped; folders kept only when they hold a 3MF file), `watch_folder`/`unwatch_folder` (emit `folder-changed`)
   - `model.rs` - `load_model` returns the scene as bytes: a 16-byte header (summary length, position count, index count), the JSON summary padded to 4 bytes, then the float32 positions and uint32 indices
   - `thumbnails.rs` - `get_thumbnail` (plate 0 is the file) with a disk cache in the app cache folder and a limit on concurrent renders
   - `file_manager.rs` - `reveal_path` in Finder
   - `file_operations.rs` - `rename_path` and `trash_path`; errors are codes (`exists`, `invalid-name`, `missing`) the sidebar turns into messages
   - `version.rs` - `backend_version`
4. **Svelte Frontend** (`frontend/src/`) - SvelteKit with the static adapter:
   - `ViewerApp.svelte` lays out the `Sidebar` and the `ViewerPane`
   - `LibraryStore` holds the scanned tree, expanded folders, selection and filter; `Sidebar` renders it as flat rows (`LibraryRow`) with keyboard navigation like flac-tools; the context menu, Return and ⌘⌫ rename inline (`RenameField`) or move to the Trash after a `ConfirmModal`
   - `ViewerStore` loads the selected file (reloading when its modification time changes) and holds the plate, bed toggle and camera requests
   - `lib/viewer/SceneView.ts` owns everything Three.js: Z-up like 3MF, renders only on change, one group per plate, beds and grids, theme colours from `themeColours.ts`. Components never touch Three.js directly, so component tests mock `SceneView`
   - `Thumbnail` loads pictures through `ThumbnailService` when they scroll into view
   - `PreferencesStore` remembers the last folder
   - `SettingsModal` has General (language) and Theme tabs
   - Theming (`theme.ts`, `colour.ts`, `styles/shared.css`), tooltips, `ConfirmModal`, `SelectMenu` and `ContextMenu` are ported from Divider

5. **Quick Look extensions** (`source/quicklook/`, Objective-C++, built by `cmake/source/targets/quicklook.cmake`) link `3mfv-lib` directly:
   - `thumbnail/` - `3mfv Thumbnail.appex` (`com.apple.quicklook.thumbnail`): `file_thumbnail` cropped to its content, so Finder icons and the preview pane show the model
   - `preview/` - `3mfv Preview.appex` (`com.apple.quicklook.preview`): a SceneKit view of every plate (the scene from `shared/TMFVPreviewScene`), turntable camera control, a plate picker and a reset button; strings in `resources/*.lproj`
   - Both are sandboxed and signed after linking with `APPLE_SIGNING_IDENTITY` when it is set, otherwise `THREEMFV_CODESIGN_IDENTITY`, otherwise ad hoc. `just bundle` sets `APPLE_SIGNING_IDENTITY` to the Escapement Audio Developer ID (team `M9T382L3AL`) with `scripts/apple-identity-env.sh`, which Tauri also uses to sign the app and the DMG. `tauri.conf.json` copies them into `Contents/PlugIns/`; `src-tauri/Info.plist` imports a 3MF type so files resolve to a type the extensions list even without a slicer installed
   - Extensions only register from an app bundle outside temporary folders. Check thumbnails with `QLThumbnailGenerator` rather than `qlmanage -t`, which ignores thumbnail extensions

The C API lives in `source/threemfv/api/`. Every function is `extern "C"` and `noexcept`. Strings returned to Rust are freed with `tmfv_string_free`.

## Product Decisions

- **No paywall, licensing or analytics.**
- **Recursive scanning.** A folder appears in the sidebar only if it holds a 3MF file somewhere beneath it.

## Coding Style

**NEVER add comments to code in this repository.** This is an absolute rule with no exceptions. It applies to **every language** — C++, Rust, TypeScript, Svelte, CSS, CMake — and to **every kind of comment**: explanatory comments, "why" comments, section headers, banner comments, doc comments, block comments above functions, inline trailing comments, and TODO/FIXME notes.

- Do NOT add comments when writing new code.
- Do NOT add comments when editing or refactoring existing code.
- If you feel something needs explaining, make the code self-documenting instead — rename a variable, extract a well-named function, or simplify the logic.
- The ONLY exception is a functional directive that is genuinely required to compile or lint correctly — e.g. `// clang-format off`, `<!-- svelte-ignore ... -->`, `#[allow(...)]`.

When copying code from Divider, Tonepath or flac-tools, strip any comments it carries.

### C++ Style

- Use `auto` for all variable declarations where the type can be deduced
- Never use `using` aliases to shorten type names — always use the full namespace-qualified name
- Static constexpr variables use `lower_snake_case` with `auto` (e.g. `static constexpr auto my_value = uint32_t {42};`)
- Format with `.clang-format`; CMake with `.cmake-format`
- Library targets build with `-Werror` and the warning set in `cmake/source/common_properties.cmake`

## Development Patterns

### Adding a New Tauri Command

1. Add the C function to `source/threemfv/api/` and declare it in `frontend/src-tauri/src/ffi/ffi.rs`
2. Wrap it safely in `frontend/src-tauri/src/ffi/`
3. Add a `#[tauri::command]` in `frontend/src-tauri/src/backend/` and register it in `main.rs`
4. Call it from the frontend with `invoke`
5. Test each layer: Catch2 for C++, `cargo test` for Rust, Vitest for the frontend

### Adding a C++ Dependency

Add it with `threemfv_add_package` (CPM) in `threemfv_add_packages` in `cmake/source/package_manager.cmake`, or in its own `cmake/source/packages/<name>.cmake` when it needs options, link it to `3mfv-lib` in `cmake/source/targets/threemfv.cmake`, and add any static library to `STATIC_LIBRARIES` in `frontend/src-tauri/build.rs`.

New C++ source folders are added to `SOURCE_DIRS` in `cmake/source/targets/threemfv.cmake`.

## Front end requirements

Every control in the front end must have a tooltip. Icons come from `lucide-svelte`.

Svelte warnings fail the build (`svelte.config.js`), including unused CSS selectors. Strings with `{placeholders}` passed as component attributes must be JavaScript strings (`title={'Remove {name}?'}`), otherwise Svelte treats the braces as expressions.

## Localisation

Interface strings are English keys passed to `$t` (`frontend/src/lib/locales/*.json`). Every new key in `en.json` must get a properly translated value in every other locale (`de`, `es`, `fr`, `hi`, `ja`, `pt-BR`, `pt-PT`, `zh`). Never copy the English string as a placeholder; a key that genuinely stays the same goes on `ALLOWED_SAME_AS_KEY` in `tests/stores/LocaleCompleteness.test.ts`. `tests/i18n/SourceStringsTranslated.test.ts` fails if the source uses a string missing from `en.json`.

## Testing

- **C++** - Catch2, in `source/tests/unit/`; fixture packages are written with miniz by `test_support`
- **Rust** - `cargo test`, tests inline in each module
- **Frontend unit** - Vitest, `frontend/tests/` excluding `components/`
- **Frontend components** - Vitest with Testing Library, `frontend/tests/components/`

## File Locations

- **C++ source** - `source/threemfv/`
- **C++ tests** - `source/tests/unit/`
- **CMake modules** - `cmake/source/`
- **Build output** - `cmake/generated/` (gitignored)
- **Binaries** - `cmake/generated/bin/`
- **Tauri app** - `frontend/src-tauri/`
- **Frontend code** - `frontend/src/`
- **Frontend tests** - `frontend/tests/`
- **Icon source** - `design/app-icon.svg` (regenerate with `npx tauri icon ../design/app-icon.svg -o src-tauri/icons` from `frontend/`, then delete the `android` and `ios` folders and the Windows logos)
