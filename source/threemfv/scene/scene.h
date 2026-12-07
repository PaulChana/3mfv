#pragma once

#include <cstdint>
#include <filesystem>
#include <string>
#include <vector>

namespace threemfv::scene {

struct scene {
    std::string summary_json;
    std::vector<float> positions;
    std::vector<std::uint32_t> indices;
};

scene load_scene (const std::filesystem::path &path);

}
