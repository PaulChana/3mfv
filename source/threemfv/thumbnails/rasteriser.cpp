#include "rasteriser.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <limits>
#include <miniz.h>
#include <stdexcept>
#include <unordered_set>

namespace threemfv::thumbnails {

namespace {

static constexpr auto supersampling = std::uint32_t {2};
static constexpr auto padding       = 0.06;

struct vector3 {
    double x {};
    double y {};
    double z {};
};

vector3 operator- (const vector3 &a, const vector3 &b) {
    return {a.x - b.x, a.y - b.y, a.z - b.z};
}

vector3 operator+ (const vector3 &a, const vector3 &b) {
    return {a.x + b.x, a.y + b.y, a.z + b.z};
}

vector3 operator* (const vector3 &a, double scale) {
    return {a.x * scale, a.y * scale, a.z * scale};
}

double dot (const vector3 &a, const vector3 &b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

vector3 cross (const vector3 &a, const vector3 &b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

vector3 normalised (const vector3 &value) {
    auto length = std::sqrt (dot (value, value));
    return length > 0.0 ? value * (1.0 / length) : value;
}

struct camera {
    vector3 right;
    vector3 up;
    vector3 forward;
};

camera isometric_camera () {
    auto toward_viewer = normalised ({0.55, -1.0, 0.85});
    auto forward       = toward_viewer * -1.0;
    auto right         = normalised (cross (forward, {0.0, 0.0, 1.0}));
    auto up            = cross (right, forward);
    return {right, up, forward};
}

struct projected {
    double x {};
    double y {};
    double depth {};
};

struct canvas {
    std::uint32_t size {};
    std::vector<float> depth;
    std::vector<std::array<double, 4>> colour;

    explicit canvas (std::uint32_t side)
        : size (side)
        , depth (static_cast<std::size_t> (side) * side, std::numeric_limits<float>::max ())
        , colour (static_cast<std::size_t> (side) * side,
                  std::array<double, 4> {0.0, 0.0, 0.0, 0.0}) {
    }
};

double edge (const projected &a, const projected &b, double x, double y) {
    return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
}

std::array<double, 3>
shaded_colour (const model::rgba &base, const vector3 &normal, const camera &view) {
    auto light     = normalised (view.forward * -0.55 + view.up * 0.6 + view.right * 0.35);
    auto diffuse   = std::max (0.0, dot (normal, light));
    auto sky       = 0.5 + 0.5 * normal.z;
    auto intensity = std::min (1.15, 0.28 + 0.62 * diffuse + 0.22 * sky);
    auto channel   = [intensity] (std::uint8_t value) {
        return std::min (1.0, static_cast<double> (value) / 255.0 * intensity);
    };
    return {channel (base.r), channel (base.g), channel (base.b)};
}

void fill_triangle (canvas &target,
                    const std::array<projected, 3> &corners,
                    const std::array<double, 3> &colour,
                    double alpha) {
    auto area = edge (corners[0], corners[1], corners[2].x, corners[2].y);
    if (std::abs (area) < 1e-12) {
        return;
    }
    auto limit = static_cast<double> (target.size - 1);
    auto min_x =
        std::clamp (std::floor (std::min ({corners[0].x, corners[1].x, corners[2].x})), 0.0, limit);
    auto max_x =
        std::clamp (std::ceil (std::max ({corners[0].x, corners[1].x, corners[2].x})), 0.0, limit);
    auto min_y =
        std::clamp (std::floor (std::min ({corners[0].y, corners[1].y, corners[2].y})), 0.0, limit);
    auto max_y =
        std::clamp (std::ceil (std::max ({corners[0].y, corners[1].y, corners[2].y})), 0.0, limit);
    for (auto y = min_y; y <= max_y; y += 1.0) {
        for (auto x = min_x; x <= max_x; x += 1.0) {
            auto sample_x = x + 0.5;
            auto sample_y = y + 0.5;
            auto w0       = edge (corners[1], corners[2], sample_x, sample_y) / area;
            auto w1       = edge (corners[2], corners[0], sample_x, sample_y) / area;
            auto w2       = 1.0 - w0 - w1;
            if (w0 < 0.0 || w1 < 0.0 || w2 < 0.0) {
                continue;
            }
            auto depth = static_cast<float> (w0 * corners[0].depth + w1 * corners[1].depth +
                                             w2 * corners[2].depth);
            auto index = static_cast<std::size_t> (y) * target.size + static_cast<std::size_t> (x);
            if (depth >= target.depth[index]) {
                continue;
            }
            target.depth[index]  = depth;
            target.colour[index] = {colour[0], colour[1], colour[2], alpha};
        }
    }
}

image downsample (const canvas &source, std::uint32_t size) {
    auto result = image {
        size, size, std::vector<std::uint8_t> (static_cast<std::size_t> (size) * size * 4, 0)};
    static constexpr auto samples = static_cast<double> (supersampling * supersampling);
    for (auto y = std::uint32_t {0}; y < size; ++y) {
        for (auto x = std::uint32_t {0}; x < size; ++x) {
            auto sum = std::array<double, 4> {0.0, 0.0, 0.0, 0.0};
            for (auto sy = std::uint32_t {0}; sy < supersampling; ++sy) {
                for (auto sx = std::uint32_t {0}; sx < supersampling; ++sx) {
                    auto index = static_cast<std::size_t> (y * supersampling + sy) * source.size +
                                 static_cast<std::size_t> (x * supersampling + sx);
                    const auto &pixel = source.colour[index];
                    for (auto channel = std::size_t {0}; channel < 3; ++channel) {
                        sum[channel] += pixel[channel] * pixel[3];
                    }
                    sum[3] += pixel[3];
                }
            }
            auto offset = (static_cast<std::size_t> (y) * size + x) * 4;
            auto alpha  = sum[3] / samples;
            for (auto channel = std::size_t {0}; channel < 3; ++channel) {
                auto value = sum[3] > 0.0 ? sum[channel] / sum[3] : 0.0;
                result.pixels[offset + channel] =
                    static_cast<std::uint8_t> (std::lround (value * 255.0));
            }
            result.pixels[offset + 3] = static_cast<std::uint8_t> (std::lround (alpha * 255.0));
        }
    }
    return result;
}

}

image render (const model::model &model,
              const std::vector<std::size_t> &items,
              std::uint32_t size) {
    if (size == 0) {
        throw std::invalid_argument {"A thumbnail needs a size"};
    }
    auto view   = isometric_camera ();
    auto wanted = std::unordered_set<std::size_t> {items.begin (), items.end ()};
    auto parts  = std::vector<const model::model_part *> {};
    for (const auto &part : model.parts) {
        if (wanted.empty () || wanted.contains (part.item_index)) {
            parts.push_back (&part);
        }
    }

    auto min_x = std::numeric_limits<double>::max ();
    auto min_y = std::numeric_limits<double>::max ();
    auto max_x = std::numeric_limits<double>::lowest ();
    auto max_y = std::numeric_limits<double>::lowest ();
    for (const auto *part : parts) {
        for (auto index = std::size_t {0}; index + 2 < part->positions.size (); index += 3) {
            auto point = vector3 {
                part->positions[index], part->positions[index + 1], part->positions[index + 2]};
            auto x = dot (point, view.right);
            auto y = dot (point, view.up);
            min_x  = std::min (min_x, x);
            max_x  = std::max (max_x, x);
            min_y  = std::min (min_y, y);
            max_y  = std::max (max_y, y);
        }
    }

    auto side   = size * supersampling;
    auto target = canvas {side};
    if (parts.empty () || min_x > max_x) {
        return downsample (target, size);
    }
    auto extent   = std::max ({max_x - min_x, max_y - min_y, 1e-6});
    auto scale    = static_cast<double> (side) * (1.0 - 2.0 * padding) / extent;
    auto centre_x = (min_x + max_x) / 2.0;
    auto centre_y = (min_y + max_y) / 2.0;
    auto half     = static_cast<double> (side) / 2.0;

    for (const auto *part : parts) {
        auto base             = part->colour.value_or (model::rgba {180, 184, 188, 255});
        auto alpha            = static_cast<double> (base.a) / 255.0;
        const auto &positions = part->positions;
        auto vertex           = [&positions] (std::uint32_t index) {
            auto offset = static_cast<std::size_t> (index) * 3;
            return vector3 {positions[offset], positions[offset + 1], positions[offset + 2]};
        };
        for (auto index = std::size_t {0}; index + 2 < part->indices.size (); index += 3) {
            auto a      = vertex (part->indices[index]);
            auto b      = vertex (part->indices[index + 1]);
            auto c      = vertex (part->indices[index + 2]);
            auto normal = normalised (cross (b - a, c - a));
            if (dot (normal, view.forward) > 0.0) {
                normal = normal * -1.0;
            }
            auto project = [&] (const vector3 &point) {
                return projected {half + (dot (point, view.right) - centre_x) * scale,
                                  half - (dot (point, view.up) - centre_y) * scale,
                                  dot (point, view.forward)};
            };
            fill_triangle (target,
                           {project (a), project (b), project (c)},
                           shaded_colour (base, normal, view),
                           alpha);
        }
    }
    return downsample (target, size);
}

std::vector<std::uint8_t> encode_png (const image &picture) {
    auto length = std::size_t {0};
    auto *data  = tdefl_write_image_to_png_file_in_memory_ex (picture.pixels.data (),
                                                              static_cast<int> (picture.width),
                                                              static_cast<int> (picture.height),
                                                              4,
                                                              &length,
                                                              6,
                                                              MZ_FALSE);
    if (data == nullptr) {
        throw std::runtime_error {"The thumbnail could not be encoded"};
    }
    auto bytes = std::vector<std::uint8_t> (static_cast<const std::uint8_t *> (data),
                                            static_cast<const std::uint8_t *> (data) + length);
    mz_free (data);
    return bytes;
}

}
