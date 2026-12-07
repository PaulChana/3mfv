#pragma once

#include <filesystem>
#include <map>
#include <string>

namespace threemfv::tests {

class temporary_directory {
public:
    temporary_directory ();
    ~temporary_directory ();

    temporary_directory (const temporary_directory &)            = delete;
    temporary_directory &operator= (const temporary_directory &) = delete;

    [[nodiscard]] const std::filesystem::path &path () const;

private:
    std::filesystem::path m_path;
};

void write_package (const std::filesystem::path &path,
                    const std::map<std::string, std::string> &entries);

std::string model_xml (const std::string &resources,
                       const std::string &build,
                       const std::string &attributes = {});

std::string cube_object (int id, double size, const std::string &attributes = {});

extern const std::string root_relationships;

}
