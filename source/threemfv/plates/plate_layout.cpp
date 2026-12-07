#include "plate_layout.h"

#include "number_parsing.h"

#include <algorithm>
#include <cmath>
#include <map>
#include <nlohmann/json.hpp>
#include <pugixml.hpp>
#include <sstream>

namespace threemfv::plates {

namespace {

static constexpr auto plate_gap_ratio     = 0.2;
static constexpr auto default_part_colour = model::rgba {0xb4, 0xb8, 0xbc, 0xff};

struct part_settings {
    std::string name;
    int extruder {};
};

struct object_settings {
    std::string name;
    int extruder {};
    std::map<std::uint32_t, part_settings> parts;
};

struct plate_instance {
    std::uint32_t object_id {};
    std::size_t instance {};
};

struct plate_settings {
    std::uint32_t number {};
    std::string name;
    std::string thumbnail;
    std::vector<plate_instance> instances;
};

struct slicer_settings {
    std::map<std::uint32_t, object_settings> objects;
    std::vector<plate_settings> plates;
};

std::map<std::string, std::string> metadata_values (const pugi::xml_node &node) {
    auto values = std::map<std::string, std::string> {};
    for (auto metadata : node.children ("metadata")) {
        auto key = std::string {metadata.attribute ("key").value ()};
        if (! key.empty ()) {
            values[key] = metadata.attribute ("value").value ();
        }
    }
    return values;
}

int extruder_value (const std::map<std::string, std::string> &values) {
    auto found = values.find ("extruder");
    if (found == values.end ()) {
        return 0;
    }
    return static_cast<int> (model::parse_unsigned (found->second).value_or (0));
}

std::uint32_t id_value (const std::map<std::string, std::string> &values, const std::string &key) {
    auto found = values.find (key);
    if (found == values.end ()) {
        return 0;
    }
    return static_cast<std::uint32_t> (model::parse_unsigned (found->second).value_or (0));
}

std::optional<slicer_settings> read_slicer_settings (const archive::zip_archive &archive) {
    auto contents = archive.read ("Metadata/model_settings.config");
    if (! contents) {
        return std::nullopt;
    }
    auto document = pugi::xml_document {};
    if (! document.load_buffer (contents->data (), contents->size ())) {
        return std::nullopt;
    }
    auto settings = slicer_settings {};
    auto config   = document.child ("config");
    for (auto object_node : config.children ("object")) {
        auto id = model::parse_unsigned (object_node.attribute ("id").value ());
        if (! id) {
            continue;
        }
        auto values = metadata_values (object_node);
        auto object = object_settings {values["name"], extruder_value (values), {}};
        for (auto part_node : object_node.children ("part")) {
            auto part_id = model::parse_unsigned (part_node.attribute ("id").value ());
            if (! part_id) {
                continue;
            }
            auto part_values = metadata_values (part_node);
            object.parts[static_cast<std::uint32_t> (*part_id)] =
                part_settings {part_values["name"], extruder_value (part_values)};
        }
        settings.objects[static_cast<std::uint32_t> (*id)] = std::move (object);
    }
    for (auto plate_node : config.children ("plate")) {
        auto values     = metadata_values (plate_node);
        auto plate      = plate_settings {};
        plate.number    = id_value (values, "plater_id");
        plate.name      = values["plater_name"];
        plate.thumbnail = values["thumbnail_file"];
        for (auto instance_node : plate_node.children ("model_instance")) {
            auto instance_values = metadata_values (instance_node);
            plate.instances.push_back ({id_value (instance_values, "object_id"),
                                        id_value (instance_values, "instance_id")});
        }
        settings.plates.push_back (std::move (plate));
    }
    return settings;
}

std::optional<nlohmann::json> read_project_settings (const archive::zip_archive &archive) {
    auto contents = archive.read ("Metadata/project_settings.config");
    if (! contents) {
        return std::nullopt;
    }
    auto json = nlohmann::json::parse (*contents, nullptr, false);
    if (json.is_discarded () || ! json.is_object ()) {
        return std::nullopt;
    }
    return json;
}

std::vector<std::string> string_list (const nlohmann::json &json, const char *key) {
    auto result = std::vector<std::string> {};
    auto found  = json.find (key);
    if (found == json.end ()) {
        return result;
    }
    if (found->is_string ()) {
        auto stream = std::stringstream {found->get<std::string> ()};
        auto entry  = std::string {};
        while (std::getline (stream, entry, ',')) {
            result.push_back (std::string {model::trim (entry)});
        }
        return result;
    }
    if (found->is_array ()) {
        for (const auto &entry : *found) {
            if (entry.is_string ()) {
                result.push_back (entry.get<std::string> ());
            }
        }
    }
    return result;
}

std::optional<std::string> ini_value (const std::string &contents, std::string_view key) {
    auto stream = std::stringstream {contents};
    auto line   = std::string {};
    while (std::getline (stream, line)) {
        auto text = model::trim (line);
        if (text.starts_with (';')) {
            text.remove_prefix (1);
            text = model::trim (text);
        }
        if (! text.starts_with (key)) {
            continue;
        }
        auto rest = model::trim (text.substr (key.size ()));
        if (rest.starts_with ('=')) {
            return std::string {model::trim (rest.substr (1))};
        }
    }
    return std::nullopt;
}

std::optional<bed> prusa_bed (const archive::zip_archive &archive) {
    auto contents = archive.read ("Metadata/Slic3r_PE.config");
    if (! contents) {
        return std::nullopt;
    }
    auto shape = ini_value (*contents, "bed_shape");
    if (! shape) {
        return std::nullopt;
    }
    auto points = std::vector<std::string> {};
    auto stream = std::stringstream {*shape};
    auto entry  = std::string {};
    while (std::getline (stream, entry, ',')) {
        points.push_back (entry);
    }
    return bed_from_points (points);
}

std::optional<model::rgba> filament_colour (const std::vector<std::string> &colours, int extruder) {
    if (extruder < 1 || static_cast<std::size_t> (extruder) > colours.size ()) {
        return std::nullopt;
    }
    return model::parse_colour (colours[static_cast<std::size_t> (extruder - 1)]);
}

void apply_part_settings (model::model &model,
                          const slicer_settings &settings,
                          const std::vector<std::string> &colours) {
    for (auto &item : model.items) {
        auto object = settings.objects.find (item.object_id);
        if (object != settings.objects.end () && ! object->second.name.empty ()) {
            item.name = object->second.name;
        }
    }
    for (auto &part : model.parts) {
        auto object = settings.objects.find (part.object_id);
        if (object == settings.objects.end ()) {
            continue;
        }
        auto extruder            = object->second.extruder;
        auto part_settings_entry = object->second.parts.find (part.mesh_object_id);
        if (part_settings_entry != object->second.parts.end ()) {
            if (! part_settings_entry->second.name.empty ()) {
                part.name = part_settings_entry->second.name;
            }
            if (part_settings_entry->second.extruder > 0) {
                extruder = part_settings_entry->second.extruder;
            }
        } else if (part.name.empty ()) {
            part.name = object->second.name;
        }
        if (auto colour = filament_colour (colours, extruder)) {
            part.colour = colour;
        }
    }
}

std::map<std::uint32_t, std::vector<std::size_t>> items_by_object (const model::model &model) {
    auto result = std::map<std::uint32_t, std::vector<std::size_t>> {};
    for (auto index = std::size_t {0}; index < model.items.size (); ++index) {
        result[model.items[index].object_id].push_back (index);
    }
    return result;
}

void place_plates (layout &result) {
    if (! result.bed) {
        return;
    }
    auto columns  = plate_columns (result.plates.size ());
    auto stride_x = result.bed->width * (1.0 + plate_gap_ratio);
    auto stride_y = result.bed->depth * (1.0 + plate_gap_ratio);
    for (auto index = std::size_t {0}; index < result.plates.size (); ++index) {
        auto column                   = static_cast<double> (index % columns);
        auto row                      = static_cast<double> (index / columns);
        result.plates[index].origin_x = column * stride_x;
        result.plates[index].origin_y = -row * stride_y;
    }
}

bool plate_contains (const layout &result, const plate &candidate, const model::vec3 &point) {
    if (! result.bed) {
        return false;
    }
    auto x = static_cast<double> (point.x) - candidate.origin_x - result.bed->min_x;
    auto y = static_cast<double> (point.y) - candidate.origin_y - result.bed->min_y;
    return x >= 0.0 && y >= 0.0 && x <= result.bed->width && y <= result.bed->depth;
}

void assign_unplaced_items (layout &result, const model::model &model) {
    auto placed = std::vector<bool> (model.items.size (), false);
    for (const auto &plate : result.plates) {
        for (auto item : plate.items) {
            placed[item] = true;
        }
    }
    for (auto index = std::size_t {0}; index < model.items.size (); ++index) {
        if (placed[index] || model.items[index].bounds.empty ()) {
            continue;
        }
        auto centre = model.items[index].bounds.centre ();
        auto target = std::find_if (
            result.plates.begin (), result.plates.end (), [&] (const plate &candidate) {
                return plate_contains (result, candidate, centre);
            });
        if (target == result.plates.end ()) {
            target = result.plates.begin ();
        }
        target->items.push_back (index);
    }
}

std::optional<std::string> existing_entry (const archive::zip_archive &archive,
                                           const std::string &name) {
    if (name.empty () || ! archive.contains (name)) {
        return std::nullopt;
    }
    return archive::zip_archive::normalise (name);
}

layout slicer_layout (const archive::zip_archive &archive,
                      model::model &model,
                      const slicer_settings &settings) {
    auto result  = layout {};
    auto project = read_project_settings (archive);
    auto colours =
        project ? string_list (*project, "filament_colour") : std::vector<std::string> {};
    if (project) {
        result.bed = bed_from_points (string_list (*project, "printable_area"));
    }
    apply_part_settings (model, settings, colours);

    auto instances = items_by_object (model);
    for (const auto &plate_entry : settings.plates) {
        auto entry      = plate {};
        entry.number    = plate_entry.number;
        entry.name      = plate_entry.name;
        entry.thumbnail = existing_entry (archive, plate_entry.thumbnail);
        if (! entry.thumbnail) {
            entry.thumbnail = existing_entry (
                archive, "Metadata/plate_" + std::to_string (entry.number) + ".png");
        }
        for (const auto &instance : plate_entry.instances) {
            auto items = instances.find (instance.object_id);
            if (items != instances.end () && instance.instance < items->second.size ()) {
                entry.items.push_back (items->second[instance.instance]);
            }
        }
        result.plates.push_back (std::move (entry));
    }
    std::sort (result.plates.begin (),
               result.plates.end (),
               [] (const plate &left, const plate &right) { return left.number < right.number; });
    if (result.plates.empty ()) {
        result.plates.push_back (plate {1, {}, 0.0, 0.0, {}, std::nullopt});
    }
    place_plates (result);
    assign_unplaced_items (result, model);
    return result;
}

layout single_plate_layout (const archive::zip_archive &archive, const model::model &model) {
    auto result = layout {};
    result.bed  = prusa_bed (archive);
    auto entry  = plate {1, {}, 0.0, 0.0, {}, std::nullopt};
    for (auto index = std::size_t {0}; index < model.items.size (); ++index) {
        entry.items.push_back (index);
    }
    entry.thumbnail = existing_entry (archive, "Metadata/plate_1.png");
    if (! entry.thumbnail) {
        entry.thumbnail = existing_entry (archive, "Metadata/thumbnail.png");
    }
    result.plates.push_back (std::move (entry));
    return result;
}

}

std::optional<bed> bed_from_points (const std::vector<std::string> &points) {
    auto area = model::bounds {};
    for (const auto &point : points) {
        auto separator = point.find ('x');
        if (separator == std::string::npos) {
            return std::nullopt;
        }
        auto x = model::parse_float (std::string_view {point}.substr (0, separator));
        auto y = model::parse_float (std::string_view {point}.substr (separator + 1));
        if (! x || ! y) {
            return std::nullopt;
        }
        area.include (model::vec3 {*x, *y, 0.0f});
    }
    if (area.empty () || area.max.x <= area.min.x || area.max.y <= area.min.y) {
        return std::nullopt;
    }
    return bed {static_cast<double> (area.min.x),
                static_cast<double> (area.min.y),
                static_cast<double> (area.max.x - area.min.x),
                static_cast<double> (area.max.y - area.min.y)};
}

std::size_t plate_columns (std::size_t plate_count) {
    if (plate_count <= 1) {
        return 1;
    }
    return static_cast<std::size_t> (std::ceil (std::sqrt (static_cast<double> (plate_count))));
}

layout read_layout (const archive::zip_archive &archive, model::model &model) {
    auto result = std::optional<layout> {};
    if (auto settings = read_slicer_settings (archive)) {
        result = slicer_layout (archive, model, *settings);
    } else {
        result = single_plate_layout (archive, model);
    }
    for (auto &part : model.parts) {
        if (! part.colour) {
            part.colour = default_part_colour;
        }
    }
    return std::move (*result);
}

}
