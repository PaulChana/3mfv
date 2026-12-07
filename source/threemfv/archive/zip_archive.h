#pragma once

#include <filesystem>
#include <memory>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace threemfv::archive {

class zip_archive {
public:
    explicit zip_archive (const std::filesystem::path &path);
    ~zip_archive ();

    zip_archive (const zip_archive &)            = delete;
    zip_archive &operator= (const zip_archive &) = delete;
    zip_archive (zip_archive &&) noexcept;
    zip_archive &operator= (zip_archive &&) noexcept;

    [[nodiscard]] std::optional<std::string> read (std::string_view name) const;
    [[nodiscard]] bool contains (std::string_view name) const;
    [[nodiscard]] std::vector<std::string> names () const;

    static std::string normalise (std::string_view name);

private:
    struct state;
    std::unique_ptr<state> m_state;
};

}
