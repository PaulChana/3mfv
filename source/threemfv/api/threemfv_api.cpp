#include "threemfv_api.h"

#include <cstdlib>

const char *tmfv_version () noexcept {
    return THREEMFV_APPLICATION_VERSION;
}

void tmfv_string_free (char *value) noexcept {
    std::free (value);
}
