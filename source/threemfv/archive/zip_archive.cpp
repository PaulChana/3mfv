#include "zip_archive.h"

#include <miniz.h>
#include <stdexcept>

namespace threemfv::archive {

struct zip_archive::state {
    mz_zip_archive zip {};
};

zip_archive::zip_archive (const std::filesystem::path &path)
    : m_state (std::make_unique<state> ()) {
    auto utf8   = path.u8string ();
    auto native = std::string {utf8.begin (), utf8.end ()};
    if (mz_zip_reader_init_file (&m_state->zip, native.c_str (), 0) == MZ_FALSE) {
        auto error = mz_zip_get_error_string (mz_zip_get_last_error (&m_state->zip));
        m_state.reset ();
        throw std::runtime_error {"Could not open " + native + " as a 3MF package: " + error};
    }
}

zip_archive::~zip_archive () {
    if (m_state) {
        mz_zip_reader_end (&m_state->zip);
    }
}

zip_archive::zip_archive (zip_archive &&) noexcept = default;

zip_archive &zip_archive::operator= (zip_archive &&) noexcept = default;

std::string zip_archive::normalise (std::string_view name) {
    while (! name.empty () && name.front () == '/') {
        name.remove_prefix (1);
    }
    auto result = std::string {name};
    for (auto &character : result) {
        if (character == '\\') {
            character = '/';
        }
    }
    return result;
}

std::optional<std::string> zip_archive::read (std::string_view name) const {
    auto entry = normalise (name);
    auto index = mz_zip_reader_locate_file (&m_state->zip, entry.c_str (), nullptr, 0);
    if (index < 0) {
        return std::nullopt;
    }
    auto size = std::size_t {0};
    auto *data =
        mz_zip_reader_extract_to_heap (&m_state->zip, static_cast<mz_uint> (index), &size, 0);
    if (data == nullptr) {
        return std::nullopt;
    }
    auto contents = std::string {static_cast<const char *> (data), size};
    mz_free (data);
    return contents;
}

bool zip_archive::contains (std::string_view name) const {
    auto entry = normalise (name);
    return mz_zip_reader_locate_file (&m_state->zip, entry.c_str (), nullptr, 0) >= 0;
}

std::vector<std::string> zip_archive::names () const {
    auto count  = mz_zip_reader_get_num_files (&m_state->zip);
    auto result = std::vector<std::string> {};
    result.reserve (count);
    for (auto index = mz_uint {0}; index < count; ++index) {
        auto stat = mz_zip_archive_file_stat {};
        if (mz_zip_reader_file_stat (&m_state->zip, index, &stat) == MZ_TRUE &&
            stat.m_is_directory == MZ_FALSE) {
            result.emplace_back (stat.m_filename);
        }
    }
    return result;
}

}
