#include "scene.h"

#include "model_reader.h"
#include "plate_layout.h"
#include "zip_archive.h"

#include <nlohmann/json.hpp>

namespace threemfv::scene {

namespace {

nlohmann::json point_json (const model::vec3 &point) {
    return nlohmann::json::array ({point.x, point.y, point.z});
}

nlohmann::json bounds_json (const model::bounds &bounds) {
    if (bounds.empty ()) {
        return nullptr;
    }
    return {{"min", point_json (bounds.min)}, {"max", point_json (bounds.max)}};
}

std::vector<std::uint32_t> plate_of_items (const plates::layout &layout, std::size_t item_count) {
    auto result = std::vector<std::uint32_t> (item_count, 0);
    for (const auto &plate : layout.plates) {
        for (auto item : plate.items) {
            result[item] = plate.number;
        }
    }
    return result;
}

}

scene load_scene (const std::filesystem::path &path) {
    auto archive     = archive::zip_archive {path};
    auto model       = model::read_model (archive);
    auto layout      = plates::read_layout (archive, model);
    auto item_plates = plate_of_items (layout, model.items.size ());

    auto result = scene {};
    auto parts  = nlohmann::json::array ();
    for (const auto &part : model.parts) {
        auto vertex_offset = result.positions.size () / 3;
        auto index_offset  = result.indices.size ();
        result.positions.insert (
            result.positions.end (), part.positions.begin (), part.positions.end ());
        result.indices.insert (result.indices.end (), part.indices.begin (), part.indices.end ());
        parts.push_back ({{"name", part.name},
                          {"item", part.item_index},
                          {"plate", item_plates[part.item_index]},
                          {"colour", model::to_hex (part.colour.value_or (model::rgba {}))},
                          {"vertexOffset", vertex_offset},
                          {"vertexCount", part.positions.size () / 3},
                          {"indexOffset", index_offset},
                          {"indexCount", part.indices.size ()},
                          {"bounds", bounds_json (part.bounds)}});
    }

    auto items = nlohmann::json::array ();
    for (auto index = std::size_t {0}; index < model.items.size (); ++index) {
        const auto &item = model.items[index];
        items.push_back ({{"name", item.name},
                          {"plate", item_plates[index]},
                          {"printable", item.printable},
                          {"bounds", bounds_json (item.bounds)}});
    }

    auto plate_list = nlohmann::json::array ();
    for (const auto &plate : layout.plates) {
        auto plate_bounds = model::bounds {};
        for (auto item : plate.items) {
            plate_bounds.include (model.items[item].bounds);
        }
        plate_list.push_back (
            {{"number", plate.number},
             {"name", plate.name},
             {"origin", nlohmann::json::array ({plate.origin_x, plate.origin_y})},
             {"items", plate.items},
             {"thumbnail", plate.thumbnail ? nlohmann::json (*plate.thumbnail) : nullptr},
             {"bounds", bounds_json (plate_bounds)}});
    }

    auto bed = nlohmann::json (nullptr);
    if (layout.bed) {
        bed = {{"minX", layout.bed->min_x},
               {"minY", layout.bed->min_y},
               {"width", layout.bed->width},
               {"depth", layout.bed->depth}};
    }

    auto thumbnail = model::package_thumbnail_path (archive);
    auto summary = nlohmann::json {{"application", model.application},
                                   {"title", model.title},
                                   {"bed", bed},
                                   {"thumbnail", thumbnail ? nlohmann::json (*thumbnail) : nullptr},
                                   {"plates", plate_list},
                                   {"items", items},
                                   {"parts", parts}};
    result.summary_json = summary.dump (-1, ' ', false, nlohmann::json::error_handler_t::replace);
    return result;
}

}
