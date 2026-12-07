#include "geometry.h"

#include "number_parsing.h"

#include <algorithm>

namespace threemfv::model {

transform::transform (const std::array<double, 12> &values)
    : m_values (values) {
}

transform transform::identity () {
    return transform {{1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0}};
}

transform transform::translation (double x, double y, double z) {
    return transform {{1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, x, y, z}};
}

std::optional<transform> transform::parse (std::string_view text) {
    auto values    = std::array<double, 12> {};
    auto remaining = text;
    for (auto &value : values) {
        auto parsed = parse_leading_double (remaining);
        if (! parsed) {
            return std::nullopt;
        }
        value     = parsed->value;
        remaining = parsed->rest;
    }
    return transform {values};
}

vec3 transform::apply (const vec3 &point) const {
    const auto &m = m_values;
    auto x        = static_cast<double> (point.x);
    auto y        = static_cast<double> (point.y);
    auto z        = static_cast<double> (point.z);
    return vec3 {static_cast<float> (x * m[0] + y * m[3] + z * m[6] + m[9]),
                 static_cast<float> (x * m[1] + y * m[4] + z * m[7] + m[10]),
                 static_cast<float> (x * m[2] + y * m[5] + z * m[8] + m[11])};
}

transform transform::then (const transform &outer) const {
    const auto &a = m_values;
    const auto &b = outer.m_values;
    auto result   = std::array<double, 12> {};
    for (auto row = std::size_t {0}; row < 4; ++row) {
        for (auto column = std::size_t {0}; column < 3; ++column) {
            auto sum = row == 3 ? b[9 + column] : 0.0;
            for (auto k = std::size_t {0}; k < 3; ++k) {
                sum += a[row * 3 + k] * b[k * 3 + column];
            }
            result[row * 3 + column] = sum;
        }
    }
    return transform {result};
}

double transform::determinant () const {
    const auto &m = m_values;
    return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) +
           m[2] * (m[3] * m[7] - m[4] * m[6]);
}

const std::array<double, 12> &transform::values () const {
    return m_values;
}

void bounds::include (const vec3 &point) {
    min = {std::min (min.x, point.x), std::min (min.y, point.y), std::min (min.z, point.z)};
    max = {std::max (max.x, point.x), std::max (max.y, point.y), std::max (max.z, point.z)};
}

void bounds::include (const bounds &other) {
    if (other.empty ()) {
        return;
    }
    include (other.min);
    include (other.max);
}

bool bounds::empty () const {
    return min.x > max.x;
}

vec3 bounds::centre () const {
    return {(min.x + max.x) / 2.0f, (min.y + max.y) / 2.0f, (min.z + max.z) / 2.0f};
}

}
