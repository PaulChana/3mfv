#pragma once

#include <cstdint>
#include <filesystem>
#include <vector>

namespace threemfv::thumbnails {

std::vector<std::uint8_t> file_thumbnail (const std::filesystem::path &path, std::uint32_t size);

std::vector<std::uint8_t>
plate_thumbnail (const std::filesystem::path &path, std::uint32_t plate, std::uint32_t size);

std::vector<std::uint8_t>
rendered_thumbnail (const std::filesystem::path &path, std::uint32_t plate, std::uint32_t size);

}
