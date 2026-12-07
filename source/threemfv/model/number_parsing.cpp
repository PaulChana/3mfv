#include "number_parsing.h"

#include <charconv>
#include <fast_float/fast_float.h>

namespace threemfv::model {

namespace {

bool is_space (char character) {
    return character == ' ' || character == '\t' || character == '\n' || character == '\r';
}

std::string_view skip_leading_space (std::string_view text) {
    while (! text.empty () && is_space (text.front ())) {
        text.remove_prefix (1);
    }
    return text;
}

std::string_view skip_plus_sign (std::string_view text) {
    if (! text.empty () && text.front () == '+') {
        text.remove_prefix (1);
    }
    return text;
}

template <typename value_type>
std::optional<value_type> parse_whole (std::string_view text) {
    text        = skip_plus_sign (trim (text));
    auto value  = value_type {};
    auto result = fast_float::from_chars (text.data (), text.data () + text.size (), value);
    if (result.ec != std::errc {} || result.ptr != text.data () + text.size ()) {
        return std::nullopt;
    }
    return value;
}

}

std::string_view trim (std::string_view text) {
    text = skip_leading_space (text);
    while (! text.empty () && is_space (text.back ())) {
        text.remove_suffix (1);
    }
    return text;
}

std::optional<parsed_number<double>> parse_leading_double (std::string_view text) {
    text        = skip_plus_sign (skip_leading_space (text));
    auto value  = 0.0;
    auto result = fast_float::from_chars (text.data (), text.data () + text.size (), value);
    if (result.ec != std::errc {}) {
        return std::nullopt;
    }
    auto consumed = static_cast<std::size_t> (result.ptr - text.data ());
    return parsed_number<double> {value, text.substr (consumed)};
}

std::optional<float> parse_float (std::string_view text) {
    return parse_whole<float> (text);
}

std::optional<double> parse_double (std::string_view text) {
    return parse_whole<double> (text);
}

std::optional<unsigned long long> parse_unsigned (std::string_view text) {
    text        = trim (text);
    auto value  = 0ULL;
    auto result = std::from_chars (text.data (), text.data () + text.size (), value);
    if (result.ec != std::errc {} || result.ptr != text.data () + text.size ()) {
        return std::nullopt;
    }
    return value;
}

}
