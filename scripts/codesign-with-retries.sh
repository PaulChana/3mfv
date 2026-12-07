#!/bin/bash

CODESIGN_ATTEMPTS="${CODESIGN_ATTEMPTS:-5}"
CODESIGN_FIRST_PAUSE="${CODESIGN_FIRST_PAUSE:-8}"

codesign_with_retries() {
    local target="${!#}"
    local attempt=1
    local pause="$CODESIGN_FIRST_PAUSE"
    local output
    while true; do
        if output="$(codesign "$@" 2>&1)"; then
            if [ -n "$output" ]; then
                echo "$output"
            fi
            return 0
        fi
        echo "$output" >&2
        if ! grep -qi 'timestamp' <<<"$output"; then
            return 1
        fi
        if [ "$attempt" -ge "$CODESIGN_ATTEMPTS" ]; then
            echo "ERROR: Apple's timestamp service failed $CODESIGN_ATTEMPTS times signing $(basename "$target")" >&2
            return 1
        fi
        echo "Timestamping $(basename "$target") failed (attempt $attempt of $CODESIGN_ATTEMPTS); retrying in ${pause}s" >&2
        sleep "$pause"
        attempt=$((attempt + 1))
        pause=$((pause * 2))
    done
}
