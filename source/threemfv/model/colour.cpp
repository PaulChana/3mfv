#include "model.h"

#include <array>

namespace threemfv::model {

namespace {

std::optional<std::uint8_t> hex_digit (char character) {
    if (character >= '0' && character <= '9') {
        return static_cast<std::uint8_t> (character - '0');
    }
    if (character >= 'a' && character <= 'f') {
        return static_cast<std::uint8_t> (character - 'a' + 10);
    }
    if (character >= 'A' && character <= 'F') {
        return static_cast<std::uint8_t> (character - 'A' + 10);
    }
    return std::nullopt;
}

std::optional<std::uint8_t> hex_byte (std::string_view text, std::size_t offset) {
    auto high = hex_digit (text[offset]);
    auto low  = hex_digit (text[offset + 1]);
    if (! high || ! low) {
        return std::nullopt;
    }
    return static_cast<std::uint8_t> (*high * 16 + *low);
}

}

std::optional<rgba> parse_colour (std::string_view text) {
    if (text.empty () || text.front () != '#') {
        return std::nullopt;
    }
    text.remove_prefix (1);
    if (text.size () != 6 && text.size () != 8) {
        return std::nullopt;
    }
    auto channels = std::array<std::uint8_t, 4> {0, 0, 0, 255};
    for (auto index = std::size_t {0}; index * 2 < text.size (); ++index) {
        auto byte = hex_byte (text, index * 2);
        if (! byte) {
            return std::nullopt;
        }
        channels[index] = *byte;
    }
    return rgba {channels[0], channels[1], channels[2], channels[3]};
}

std::string to_hex (const rgba &colour) {
    static constexpr auto digits = std::string_view {"0123456789abcdef"};
    auto result                  = std::string {"#"};
    for (auto channel : {colour.r, colour.g, colour.b}) {
        result += digits[channel / 16];
        result += digits[channel % 16];
    }
    return result;
}

}
