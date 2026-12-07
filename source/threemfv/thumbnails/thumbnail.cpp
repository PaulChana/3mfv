#include "thumbnail.h"

#include "model_reader.h"
#include "plate_layout.h"
#include "rasteriser.h"
#include "zip_archive.h"

#include <algorithm>
#include <optional>
#include <string>

namespace threemfv::thumbnails {

namespace {

static constexpr auto png_signature = std::string_view {"\x89PNG\r\n\x1a\n"};

std::optional<std::vector<std::uint8_t>> embedded_png (const archive::zip_archive &archive,
                                                       const std::string &name) {
    auto contents = archive.read (name);
    if (! contents || ! contents->starts_with (png_signature)) {
        return std::nullopt;
    }
    return std::vector<std::uint8_t> (contents->begin (), contents->end ());
}

std::vector<std::uint8_t>
render_plate (const archive::zip_archive &archive, std::uint32_t plate, std::uint32_t size) {
    auto model  = model::read_model (archive);
    auto layout = plates::read_layout (archive, model);
    auto items  = std::vector<std::size_t> {};
    auto match  = std::find_if (
        layout.plates.begin (), layout.plates.end (), [plate] (const plates::plate &entry) {
            return plate == 0 ? ! entry.items.empty () : entry.number == plate;
        });
    if (match != layout.plates.end ()) {
        items = match->items;
    }
    return encode_png (render (model, items, size));
}

}

std::vector<std::uint8_t> file_thumbnail (const std::filesystem::path &path, std::uint32_t size) {
    auto archive    = archive::zip_archive {path};
    auto candidates = std::vector<std::string> {"Metadata/plate_1.png"};
    if (auto packaged = model::package_thumbnail_path (archive)) {
        candidates.push_back (*packaged);
    }
    candidates.emplace_back ("Metadata/thumbnail.png");
    for (const auto &candidate : candidates) {
        if (auto png = embedded_png (archive, candidate)) {
            return *png;
        }
    }
    return render_plate (archive, 0, size);
}

std::vector<std::uint8_t>
plate_thumbnail (const std::filesystem::path &path, std::uint32_t plate, std::uint32_t size) {
    auto archive = archive::zip_archive {path};
    if (auto png = embedded_png (archive, "Metadata/plate_" + std::to_string (plate) + ".png")) {
        return *png;
    }
    return render_plate (archive, plate, size);
}

std::vector<std::uint8_t>
rendered_thumbnail (const std::filesystem::path &path, std::uint32_t plate, std::uint32_t size) {
    auto archive = archive::zip_archive {path};
    return render_plate (archive, plate, size);
}

}
