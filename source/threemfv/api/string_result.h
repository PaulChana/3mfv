#pragma once

#include <cstdlib>
#include <cstring>
#include <new>
#include <string>

namespace threemfv::api {

[[nodiscard]] inline char *copy_string (const std::string &value) {
    auto *copy = static_cast<char *> (std::malloc (value.size () + 1));
    if (copy == nullptr) {
        throw std::bad_alloc {};
    }
    std::memcpy (copy, value.c_str (), value.size () + 1);
    return copy;
}

}
