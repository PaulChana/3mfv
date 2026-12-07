#pragma once

#ifdef __cplusplus
extern "C" {
#endif

const char *tmfv_version () noexcept;

void tmfv_string_free (char *value) noexcept;

#ifdef __cplusplus
}
#endif
