#include "test_support.h"

#include <atomic>
#include <chrono>
#include <miniz.h>
#include <sstream>
#include <stdexcept>

namespace threemfv::tests {

const std::string root_relationships =
    R"(<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>)";

temporary_directory::temporary_directory () {
    static auto counter = std::atomic<int> {0};
    auto stamp          = std::chrono::steady_clock::now ().time_since_epoch ().count ();
    m_path = std::filesystem::temp_directory_path () /
             ("3mfv-tests-" + std::to_string (stamp) + "-" + std::to_string (counter++));
    std::filesystem::create_directories (m_path);
}

temporary_directory::~temporary_directory () {
    auto error = std::error_code {};
    std::filesystem::remove_all (m_path, error);
}

const std::filesystem::path &temporary_directory::path () const {
    return m_path;
}

void write_package (const std::filesystem::path &path,
                    const std::map<std::string, std::string> &entries) {
    auto zip = mz_zip_archive {};
    if (mz_zip_writer_init_file (&zip, path.string ().c_str (), 0) == MZ_FALSE) {
        throw std::runtime_error {"could not create " + path.string ()};
    }
    for (const auto &[name, contents] : entries) {
        mz_zip_writer_add_mem (&zip,
                               name.c_str (),
                               contents.data (),
                               contents.size (),
                               static_cast<mz_uint> (MZ_DEFAULT_COMPRESSION));
    }
    mz_zip_writer_finalize_archive (&zip);
    mz_zip_writer_end (&zip);
}

std::string
model_xml (const std::string &resources, const std::string &build, const std::string &attributes) {
    return R"(<?xml version="1.0" encoding="UTF-8"?>
<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" )" +
           (attributes.find ("unit=") == std::string::npos ? attributes + R"( unit="millimeter")"
                                                           : attributes) +
           R"(>
 <metadata name="Application">Test Slicer</metadata>
 <metadata name="Title">Fixture</metadata>
 <resources>)" +
           resources + R"(</resources>
 <build>)" +
           build + R"(</build>
</model>)";
}

std::string cube_object (int id, double size, const std::string &attributes) {
    auto stream = std::ostringstream {};
    stream << "<object id=\"" << id << "\" type=\"model\" " << attributes << "><mesh><vertices>";
    for (auto corner = 0; corner < 8; ++corner) {
        stream << "<vertex x=\"" << ((corner & 1) != 0 ? size : 0.0) << "\" y=\""
               << ((corner & 2) != 0 ? size : 0.0) << "\" z=\"" << ((corner & 4) != 0 ? size : 0.0)
               << "\"/>";
    }
    stream << "</vertices><triangles>";
    static constexpr int faces[12][3] = {{0, 2, 1},
                                         {1, 2, 3},
                                         {4, 5, 6},
                                         {5, 7, 6},
                                         {0, 1, 4},
                                         {1, 5, 4},
                                         {2, 6, 3},
                                         {3, 6, 7},
                                         {0, 4, 2},
                                         {2, 4, 6},
                                         {1, 3, 5},
                                         {3, 7, 5}};
    for (const auto &face : faces) {
        stream << "<triangle v1=\"" << face[0] << "\" v2=\"" << face[1] << "\" v3=\"" << face[2]
               << "\"/>";
    }
    stream << "</triangles></mesh></object>";
    return stream.str ();
}

}
