#pragma once

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct tmfv_scene tmfv_scene;

tmfv_scene *tmfv_scene_load (const char *path, char **error) noexcept;

void tmfv_scene_free (tmfv_scene *scene) noexcept;

const char *tmfv_scene_summary_json (const tmfv_scene *scene) noexcept;

const float *tmfv_scene_positions (const tmfv_scene *scene, size_t *count) noexcept;

const uint32_t *tmfv_scene_indices (const tmfv_scene *scene, size_t *count) noexcept;

uint8_t *tmfv_thumbnail_png (const char *path,
                             uint32_t plate,
                             uint32_t size,
                             size_t *length,
                             char **error) noexcept;

uint8_t *tmfv_rendered_thumbnail_png (const char *path,
                                      uint32_t plate,
                                      uint32_t size,
                                      size_t *length,
                                      char **error) noexcept;

void tmfv_buffer_free (uint8_t *buffer) noexcept;

#ifdef __cplusplus
}
#endif
