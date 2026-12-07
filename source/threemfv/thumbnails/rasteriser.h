#pragma once

#include "model.h"

#include <cstdint>
#include <vector>

namespace threemfv::thumbnails {

struct image {
    std::uint32_t width {};
    std::uint32_t height {};
    std::vector<std::uint8_t> pixels;
};

image render (const model::model &model, const std::vector<std::size_t> &items, std::uint32_t size);

std::vector<std::uint8_t> encode_png (const image &picture);

}
