#include "threemfv_model.h"

#include "scene.h"
#include "string_result.h"
#include "thumbnail.h"

#include <cstdlib>
#include <cstring>
#include <exception>
#include <filesystem>
#include <string>

struct tmfv_scene {
    threemfv::scene::scene contents;
};

namespace {

void report (char **error, const std::string &message) {
    if (error == nullptr) {
        return;
    }
    try {
        *error = threemfv::api::copy_string (message);
    } catch (...) {
        *error = nullptr;
    }
}

std::filesystem::path utf8_path (const char *path) {
    return std::filesystem::path {std::u8string {reinterpret_cast<const char8_t *> (path)}};
}

template <typename producer_type>
uint8_t *
png_result (const char *path, size_t *length, char **error, producer_type &&produce) noexcept {
    if (error != nullptr) {
        *error = nullptr;
    }
    if (length != nullptr) {
        *length = 0;
    }
    if (path == nullptr) {
        report (error, "No file was given");
        return nullptr;
    }
    try {
        auto bytes   = produce (utf8_path (path));
        auto *buffer = static_cast<uint8_t *> (std::malloc (bytes.size ()));
        if (buffer == nullptr) {
            report (error, "Out of memory");
            return nullptr;
        }
        std::memcpy (buffer, bytes.data (), bytes.size ());
        if (length != nullptr) {
            *length = bytes.size ();
        }
        return buffer;
    } catch (const std::exception &exception) {
        report (error, exception.what ());
    } catch (...) {
        report (error, "The thumbnail could not be made");
    }
    return nullptr;
}

}

tmfv_scene *tmfv_scene_load (const char *path, char **error) noexcept {
    if (error != nullptr) {
        *error = nullptr;
    }
    if (path == nullptr) {
        report (error, "No file was given");
        return nullptr;
    }
    try {
        return new tmfv_scene {threemfv::scene::load_scene (utf8_path (path))};
    } catch (const std::exception &exception) {
        report (error, exception.what ());
    } catch (...) {
        report (error, "The 3MF file could not be read");
    }
    return nullptr;
}

void tmfv_scene_free (tmfv_scene *scene) noexcept {
    delete scene;
}

const char *tmfv_scene_summary_json (const tmfv_scene *scene) noexcept {
    return scene == nullptr ? nullptr : scene->contents.summary_json.c_str ();
}

const float *tmfv_scene_positions (const tmfv_scene *scene, size_t *count) noexcept {
    if (scene == nullptr) {
        if (count != nullptr) {
            *count = 0;
        }
        return nullptr;
    }
    if (count != nullptr) {
        *count = scene->contents.positions.size ();
    }
    return scene->contents.positions.data ();
}

const uint32_t *tmfv_scene_indices (const tmfv_scene *scene, size_t *count) noexcept {
    if (scene == nullptr) {
        if (count != nullptr) {
            *count = 0;
        }
        return nullptr;
    }
    if (count != nullptr) {
        *count = scene->contents.indices.size ();
    }
    return scene->contents.indices.data ();
}

uint8_t *tmfv_thumbnail_png (const char *path,
                             uint32_t plate,
                             uint32_t size,
                             size_t *length,
                             char **error) noexcept {
    return png_result (path, length, error, [plate, size] (const std::filesystem::path &file) {
        return plate == 0 ? threemfv::thumbnails::file_thumbnail (file, size)
                          : threemfv::thumbnails::plate_thumbnail (file, plate, size);
    });
}

uint8_t *tmfv_rendered_thumbnail_png (const char *path,
                                      uint32_t plate,
                                      uint32_t size,
                                      size_t *length,
                                      char **error) noexcept {
    return png_result (path, length, error, [plate, size] (const std::filesystem::path &file) {
        return threemfv::thumbnails::rendered_thumbnail (file, plate, size);
    });
}

void tmfv_buffer_free (uint8_t *buffer) noexcept {
    std::free (buffer);
}
