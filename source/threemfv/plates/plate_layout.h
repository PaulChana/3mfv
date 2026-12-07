#pragma once

#include "model.h"
#include "zip_archive.h"

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

namespace threemfv::plates {

struct bed {
    double min_x {};
    double min_y {};
    double width {};
    double depth {};
};

struct plate {
    std::uint32_t number {};
    std::string name;
    double origin_x {};
    double origin_y {};
    std::vector<std::size_t> items;
    std::optional<std::string> thumbnail;
};

struct layout {
    std::optional<plates::bed> bed;
    std::vector<plate> plates;
};

std::optional<bed> bed_from_points (const std::vector<std::string> &points);

std::size_t plate_columns (std::size_t plate_count);

layout read_layout (const archive::zip_archive &archive, model::model &model);

}
