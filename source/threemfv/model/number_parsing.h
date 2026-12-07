#pragma once

#include <optional>
#include <string_view>

namespace threemfv::model {

template <typename value_type>
struct parsed_number {
    value_type value;
    std::string_view rest;
};

std::optional<parsed_number<double>> parse_leading_double (std::string_view text);

std::optional<float> parse_float (std::string_view text);

std::optional<double> parse_double (std::string_view text);

std::optional<unsigned long long> parse_unsigned (std::string_view text);

std::string_view trim (std::string_view text);

}
