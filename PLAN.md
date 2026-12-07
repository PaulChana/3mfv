# 3mfv plan

3mfv is a macOS viewer for folders of 3MF files. The user chooses a folder; 3mfv scans it recursively and shows the folders and 3MF files in a sidebar tree with a rendered thumbnail beside each file. Selecting a file shows its plates in a 3D viewport that the user can rotate, pan and zoom.

It uses the same three-layer architecture, tooling, theming and conventions as Divider (`/Users/paulchana/Development/divider`). Code is copied from Divider, never shared.

## Decisions

- **Name.** The product, window, bundle and binary are all `3mfv`. Rust packages and C identifiers cannot start with a digit, so the Cargo package is `threemfv` (with `[[bin]] name = "3mfv"`), the C++ namespace is `threemfv`, the C API prefix is `tmfv_`, and the CMake library target is `3mfv-lib`.
- **Platform.** macOS only for now. Windows code paths are not copied from Divider.
- **Localisation.** Every interface string goes through `$t`, with the same nine locales and completeness tests as Divider.
- **Analytics.** Not ported.
- **Scanning.** Recursive. The sidebar shows the folder tree, the same as the flac-tools sidebar (`/Users/paulchana/Development/flac-tools/app/src/lib/Sidebar.svelte`, `TreeItem.svelte`). A folder appears only if it contains a 3MF file somewhere beneath it.
- **Dev server port.** 5175 (Tonepath uses 5173 and Divider uses 5174).

## Architecture

```
Svelte UI (Three.js viewport) → Tauri commands → Rust FFI → C++ library (3mfv-lib)
```

### C++ core (`source/threemfv/`)

Dependencies come through CPM: miniz (zip), pugixml (XML), stb_image_write (PNG) and Catch2 (tests).

- **`archive/`** reads the zip. It finds the root model through `_rels/.rels`.
- **`model/`** parses resources, objects, meshes, components and build items, and applies the 3×4 transforms. It supports the Production extension (`p:path` into `3D/Objects/*.model`, which Bambu Studio and Orca use) and reads colours from `basematerials`, `colorgroup` and the slicer's filament colours.
- **`plates/`** works out the plates:
  1. Bambu Studio and Orca: `Metadata/model_settings.config` (`<plate>` → object ids) and the bed layout.
  2. PrusaSlicer with multiple beds: `Metadata/Slic3r_PE_model.config`.
  3. Anything else: one plate with every build item.
- **`thumbnails/`** uses the image embedded in the file (`Metadata/plate_N.png`, `Metadata/thumbnail.png`). If there isn't one, a multithreaded software rasteriser renders an isometric, flat-shaded PNG.
- **`api/`** contains `extern "C"` and `noexcept` functions. Meshes are returned as flat buffers: float32 positions, uint32 indices, and per-object colour and plate.

### Rust / Tauri (`frontend/src-tauri/`)

- `choose_folder`, using the dialog plugin. The front end saves the last folder in `preferences.json`.
- `scan_folder(root)` walks the folder recursively and returns the pruned tree of folders and `.3mf` files.
- `get_thumbnail(path, plate?)` caches thumbnails in the app cache, keyed by path, modification time and size. Thumbnails are generated on a thread pool, and a `thumbnail-ready` event is emitted for each one.
- `load_model(path)` returns `tauri::ipc::Response` raw bytes (an `ArrayBuffer` in JS) after a JSON header with the objects, plates, bounds and colours.
- `watch_folder`, using the `notify` crate, emits `folder-changed`.
- `reveal_path` reveals a file in Finder.
- The native menu has Open Folder… and Settings….

### Svelte front end (`frontend/src/`)

- **Sidebar.** A folder tree in the style of flac-tools: chevrons, open/closed folder icons, and arrow-key navigation (↑↓ to move, → to expand, ← to collapse or go to the parent). Each file row has a thumbnail. Right-click offers Reveal in Finder. Other controls: a search filter, Open Folder and Refresh.
- **Viewer.** Three.js with `OrbitControls`, a bed grid and lights. The toolbar has reset view, preset views (iso, top, front, side), a bed toggle and fit to view.
- **Plates.** A strip of plate tabs, each with a thumbnail, plus "All plates".
- **Theming.** Copied from Divider: the four palettes, the accent presets and a custom accent. The viewer's background, grid and highlight colours are read from the CSS variables.
- **Settings.** A General tab (language) and a Theme tab.
- **Icons.** `lucide-svelte`. Every control has a tooltip.

### Tooling

Copied from Divider:

- CMake presets (Debug, Release, Asan, Tsan), the `justfile`, and the configs for clang-format, clang-tidy, cmake-format, prettier, ESLint, rustfmt and clippy.
- `.vscode/` launch configurations:
  - Run 3mfv (Debug) and Run 3mfv (Release) through `npm run tauri` and `npm run tauri:release`.
  - Debug 3mfv and Debug 3mfv (Release) through CodeLLDB.
  - The test runners.

## Steps

Steps 1 to 6 are done. Step 7 has the sidebar filter and keyboard shortcuts; colours come from objects, parts and filaments.

1. **Scaffold.** Build system, theming, settings, localisation and an empty themed window. Run and debug from VSCode in both Debug and Release.
2. **Folder tree.** Choose a folder, scan it recursively, show the sidebar tree with placeholder thumbnails, and watch for changes.
3. **Parser.** Zip, core model, components, transforms and the Production extension, with Catch2 tests on sample files from PrusaSlicer, Bambu Studio, Orca and Cura.
4. **Viewer.** Binary mesh transfer, Three.js scene, orbit controls, fit to view and the bed grid.
5. **Plates.** Plate parsing, the plate strip and framing each plate.
6. **Thumbnails.** Embedded images, the software rasteriser, the disk cache and progressive filling of the sidebar.
7. **Polish.** Colours and materials, search, keyboard shortcuts and large-file performance (geometry merged by colour, parsing in a Web Worker).

## Since then

- **Rename and Move to Trash** in the sidebar's context menu, with Return and ⌘⌫. Renaming a file keeps its `.3mf` extension.
- **Quick Look.** A thumbnail extension gives Finder a picture of the model, and a preview extension shows every plate in 3D when you press Space, with a plate picker.

## Not done yet

- Colours painted onto individual triangles (Bambu `paint_color`) are not read; parts take their object's or filament's colour.
- The thumbnail cache is never pruned.
- Very large files are not merged by colour before drawing.
