#pragma once

#include "geometry.h"

#include <cstdint>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace threemfv::model {

struct rgba {
    std::uint8_t r {};
    std::uint8_t g {};
    std::uint8_t b {};
    std::uint8_t a {255};
};

std::optional<rgba> parse_colour (std::string_view text);

std::string to_hex (const rgba &colour);

struct model_part {
    std::string name;
    std::uint32_t object_id {};
    std::uint32_t mesh_object_id {};
    std::size_t item_index {};
    std::optional<rgba> colour;
    std::vector<float> positions;
    std::vector<std::uint32_t> indices;
    model::bounds bounds;
};

struct build_item {
    std::uint32_t object_id {};
    std::string name;
    bool printable {true};
    model::bounds bounds;
};

struct model {
    std::string application;
    std::string title;
    std::vector<build_item> items;
    std::vector<model_part> parts;
};

}
