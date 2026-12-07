#!/bin/bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
. "$PROJECT_DIR/scripts/apple-signing-env.sh"
. "$PROJECT_DIR/scripts/codesign-with-retries.sh"

BUNDLE_DIR="$PROJECT_DIR/frontend/src-tauri/target/release/bundle"
VERSION=$(node -e "console.log(require('$PROJECT_DIR/frontend/src-tauri/tauri.conf.json').version)")
APP="$BUNDLE_DIR/macos/3mfv.app"
DMG="$BUNDLE_DIR/dmg/3mfv_${VERSION}_aarch64.dmg"

if [ ! -f "$DMG" ]; then
    echo "error: no DMG for version $VERSION at $DMG" >&2
    exit 1
fi

echo ""
echo "═══ Verifying the app ═══"
codesign --verify --deep --strict --verbose=2 "$APP"
xcrun stapler validate "$APP"
spctl --assess --type execute --verbose=2 "$APP"

echo ""
echo "═══ Notarising $(basename "$DMG") ═══"
codesign_with_retries --force --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$DMG"
NOTARYTOOL_EXIT=0
SUBMISSION=$(
    xcrun notarytool submit "$DMG" --keychain-profile "$THREEMFV_NOTARY_PROFILE" \
        --wait --timeout 1h --output-format json
) || NOTARYTOOL_EXIT=$?

read_submission_field() {
    node -e "
        try {
            const value = JSON.parse(process.argv[1])[process.argv[2]];
            if (value === undefined) process.exit(1);
            console.log(value);
        } catch {
            process.exit(1);
        }
    " "$SUBMISSION" "$1"
}

if ! SUBMISSION_ID=$(read_submission_field id) || ! STATUS=$(read_submission_field status); then
    echo "error: notarytool submit failed (exit $NOTARYTOOL_EXIT) without a usable submission result:" >&2
    echo "$SUBMISSION" >&2
    exit 1
fi
echo "Submission $SUBMISSION_ID: $STATUS"

if [ "$STATUS" != "Accepted" ]; then
    xcrun notarytool log "$SUBMISSION_ID" --keychain-profile "$THREEMFV_NOTARY_PROFILE" >&2
    exit 1
fi

xcrun stapler staple "$DMG"

echo ""
echo "═══ Verifying the DMG ═══"
xcrun stapler validate "$DMG"
spctl --assess --type open --context context:primary-signature --verbose=2 "$DMG"
