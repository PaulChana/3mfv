project_dir := replace(justfile_directory(), "\\", "/")
frontend_dir := project_dir / "frontend"
tauri_dir := frontend_dir / "src-tauri"
bin_dir := project_dir / "cmake/generated/bin"

default_config := "Debug"

# List available recipes
default:
    @just --list

# Generate CMake project files
generate config=default_config:
    cmake -DCMAKE_BUILD_TYPE={{config}} --preset {{config}} -S {{project_dir}} -B {{project_dir}}/cmake/generated/build/{{config}}

# Build the C++ library
build config=default_config: (generate config)
    cmake --build {{project_dir}}/cmake/generated/build/{{config}} --target 3mfv-lib -j 8

# Build the C++ tests
build-tests config=default_config: (generate config)
    cmake --build {{project_dir}}/cmake/generated/build/{{config}} --target 3mfv-tests -j 8

# Build the Quick Look thumbnail and preview extensions
build-quicklook config=default_config: (generate config)
    cmake --build {{project_dir}}/cmake/generated/build/{{config}} --target 3mfv-quicklook -j 8

# Run the Tauri app in dev mode
run:
    cd {{frontend_dir}} && npm run tauri

# Run the Tauri app in release mode
run-release:
    cd {{frontend_dir}} && npm run tauri:release

# Build the release app bundle, signed with the Escapement Audio Developer ID
bundle:
    #!/usr/bin/env bash
    set -euo pipefail
    . {{project_dir}}/scripts/apple-identity-env.sh
    echo "Signing identity: $APPLE_SIGNING_IDENTITY"
    rm -rf "{{bin_dir}}/3mfv Thumbnail.appex" "{{bin_dir}}/3mfv Preview.appex"
    cd {{frontend_dir}} && npm run tauri:build
    codesign --verify --deep --strict "{{tauri_dir}}/target/release/bundle/macos/3mfv.app"
    codesign -dv "{{tauri_dir}}/target/release/bundle/macos/3mfv.app" 2>&1 | grep -E "^(Authority=Developer|TeamIdentifier)"

# Build the signed bundle, then notarise and staple the app and the DMG
release:
    #!/usr/bin/env bash
    set -euo pipefail
    . {{project_dir}}/scripts/apple-signing-env.sh
    just bundle
    bash {{project_dir}}/scripts/notarize-dmg.sh
    echo ""
    echo "Notarised: {{tauri_dir}}/target/release/bundle/dmg"

# Notarise and staple the DMG from the last build
notarize-dmg:
    bash {{project_dir}}/scripts/notarize-dmg.sh

# Check the Developer ID certificate and both notarisation credentials
notary-check:
    #!/usr/bin/env bash
    set -euo pipefail
    . {{project_dir}}/scripts/apple-signing-env.sh
    echo "Signing identity: $APPLE_SIGNING_IDENTITY"
    echo "Apple ID:         $APPLE_ID"
    echo "notarytool profile '$THREEMFV_NOTARY_PROFILE' is accepted by Apple."

# Store the Apple ID app-specific password used to notarise the app (prompts, nothing echoed)
notary-password apple_id:
    security add-generic-password -U -a "{{apple_id}}" -s tonepath-apple-notary -w

# Bundle the app, copy it to /Applications and register its Quick Look extensions
install-app: bundle
    rm -rf /Applications/3mfv.app
    ditto {{tauri_dir}}/target/release/bundle/macos/3mfv.app /Applications/3mfv.app
    /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f -R /Applications/3mfv.app
    qlmanage -r
    qlmanage -r cache

# Run the C++ unit tests
test-cpp config=default_config: (build-tests config)
    {{bin_dir}}/3mfv-tests

# Load every 3MF file in a folder with the C++ parser
test-samples samples_dir config=default_config: (build-tests config)
    THREEMFV_TEST_SAMPLES_DIR={{samples_dir}} {{bin_dir}}/3mfv-tests "[samples]"

# Run the Rust tests
test-rust: (build "Debug")
    cd {{tauri_dir}} && cargo test

# Run the frontend unit tests
test-frontend-unit:
    cd {{frontend_dir}} && npm run test:unit

# Run the frontend component tests
test-frontend-components:
    cd {{frontend_dir}} && npm run test:components

# Run all the frontend tests
test-frontend:
    cd {{frontend_dir}} && npm run test:all

# Run every test suite
test config=default_config: (test-cpp config) test-rust test-frontend

# Type-check the frontend
check-frontend:
    cd {{frontend_dir}} && npm run check

# Check Rust compilation
check-rust:
    cd {{tauri_dir}} && cargo check

# Format C++, CMake, frontend and Rust code
format:
    cd {{project_dir}} && find source \( -name '*.h' -o -name '*.cpp' -o -name '*.mm' \) | xargs clang-format -i
    cd {{project_dir}} && find cmake/source -name '*.cmake' | xargs cmake-format -i && cmake-format -i CMakeLists.txt
    cd {{frontend_dir}} && npm run format
    cd {{tauri_dir}} && cargo fmt

# Check C++ and CMake formatting
lint-cpp:
    cd {{project_dir}} && find source \( -name '*.h' -o -name '*.cpp' -o -name '*.mm' \) | xargs clang-format --dry-run -Werror
    cd {{project_dir}} && find cmake/source -name '*.cmake' | xargs cmake-format --check && cmake-format --check CMakeLists.txt

# Lint frontend code
lint-frontend:
    cd {{frontend_dir}} && npm run lint

# Lint Rust code
lint-rust: (build "Debug")
    cd {{tauri_dir}} && cargo fmt --check
    cd {{tauri_dir}} && cargo clippy --all-targets -- -D warnings

# Lint everything
lint: lint-cpp lint-frontend lint-rust

# Install frontend dependencies
install:
    cd {{frontend_dir}} && npm install

# Clean C++ build artifacts
clean-cpp:
    rm -rf {{project_dir}}/cmake/generated/build {{project_dir}}/cmake/generated/bin

# Clean Rust build artifacts
clean-rust:
    cd {{tauri_dir}} && cargo clean

# Clean everything
clean: clean-cpp clean-rust
