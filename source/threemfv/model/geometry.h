#pragma once

#include <array>
#include <limits>
#include <optional>
#include <string_view>

namespace threemfv::model {

struct vec3 {
    float x {};
    float y {};
    float z {};
};

class transform {
public:
    static transform identity ();
    static transform translation (double x, double y, double z);
    static std::optional<transform> parse (std::string_view text);

    [[nodiscard]] vec3 apply (const vec3 &point) const;
    [[nodiscard]] transform then (const transform &outer) const;
    [[nodiscard]] double determinant () const;
    [[nodiscard]] const std::array<double, 12> &values () const;

private:
    explicit transform (const std::array<double, 12> &values);

    std::array<double, 12> m_values;
};

struct bounds {
    vec3 min {std::numeric_limits<float>::max (),
              std::numeric_limits<float>::max (),
              std::numeric_limits<float>::max ()};
    vec3 max {std::numeric_limits<float>::lowest (),
              std::numeric_limits<float>::lowest (),
              std::numeric_limits<float>::lowest ()};

    void include (const vec3 &point);
    void include (const bounds &other);
    [[nodiscard]] bool empty () const;
    [[nodiscard]] vec3 centre () const;
};

}
