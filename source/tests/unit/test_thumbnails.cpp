#include "model_reader.h"
#include "rasteriser.h"
#include "test_support.h"
#include "threemfv_api.h"
#include "threemfv_model.h"
#include "thumbnail.h"
#include "zip_archive.h"

#include <catch2/catch_test_macros.hpp>
#include <cstdint>
#include <string>
#include <vector>

namespace {

const auto fake_png = std::string {"\x89PNG\r\n\x1a\nembedded"};

std::map<std::string, std::string> cube_package () {
    return {
        {"_rels/.rels", threemfv::tests::root_relationships},
        {"3D/3dmodel.model",
         threemfv::tests::model_xml (
             threemfv::tests::cube_object (1, 10.0) + threemfv::tests::cube_object (2, 10.0),
             R"(<item objectid="1"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 300 0 0"/>)")}};
}

std::uint32_t big_endian (const std::vector<std::uint8_t> &bytes, std::size_t offset) {
    return static_cast<std::uint32_t> (bytes[offset]) << 24 |
           static_cast<std::uint32_t> (bytes[offset + 1]) << 16 |
           static_cast<std::uint32_t> (bytes[offset + 2]) << 8 |
           static_cast<std::uint32_t> (bytes[offset + 3]);
}

bool is_png (const std::vector<std::uint8_t> &bytes) {
    return bytes.size () > 24 &&
           std::string (bytes.begin (), bytes.begin () + 8) == "\x89PNG\r\n\x1a\n";
}

std::uint8_t
alpha_at (const threemfv::thumbnails::image &picture, std::uint32_t x, std::uint32_t y) {
    return picture.pixels[(static_cast<std::size_t> (y) * picture.width + x) * 4 + 3];
}

}

TEST_CASE ("a file's embedded plate picture is its thumbnail", "[thumbnails]") {
    auto directory                  = threemfv::tests::temporary_directory {};
    auto path                       = directory.path () / "embedded.3mf";
    auto entries                    = cube_package ();
    entries["Metadata/plate_1.png"] = fake_png;
    threemfv::tests::write_package (path, entries);

    auto bytes = threemfv::thumbnails::file_thumbnail (path, 64);

    REQUIRE (std::string (bytes.begin (), bytes.end ()) == fake_png);
}

TEST_CASE ("the package thumbnail is used when there is no plate picture", "[thumbnails]") {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "packaged.3mf";
    auto entries   = cube_package ();
    entries["_rels/.rels"] =
        R"(<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
             <Relationship Target="/3D/3dmodel.model" Id="r" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
             <Relationship Target="/Auxiliaries/.thumbnails/thumbnail_3mf.png" Id="t" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>
           </Relationships>)";
    entries["Auxiliaries/.thumbnails/thumbnail_3mf.png"] = fake_png;
    threemfv::tests::write_package (path, entries);

    auto bytes = threemfv::thumbnails::file_thumbnail (path, 64);

    REQUIRE (std::string (bytes.begin (), bytes.end ()) == fake_png);
}

TEST_CASE ("files without pictures are rendered", "[thumbnails]") {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "plain.3mf";
    threemfv::tests::write_package (path, cube_package ());

    auto bytes = threemfv::thumbnails::file_thumbnail (path, 96);

    REQUIRE (is_png (bytes));
    REQUIRE (big_endian (bytes, 16) == 96);
    REQUIRE (big_endian (bytes, 20) == 96);
}

TEST_CASE ("rendered thumbnails are transparent around the model", "[thumbnails]") {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "plain.3mf";
    threemfv::tests::write_package (path, cube_package ());
    auto archive = threemfv::archive::zip_archive {path};
    auto model   = threemfv::model::read_model (archive);

    auto picture = threemfv::thumbnails::render (model, {0}, 64);

    REQUIRE (picture.width == 64);
    REQUIRE (alpha_at (picture, 32, 32) == 255);
    REQUIRE (alpha_at (picture, 0, 0) == 0);
}

TEST_CASE ("an empty selection renders an empty picture", "[thumbnails]") {
    auto model = threemfv::model::model {};

    auto picture = threemfv::thumbnails::render (model, {}, 16);

    REQUIRE (picture.pixels.size () == 16 * 16 * 4);
    REQUIRE (alpha_at (picture, 8, 8) == 0);
}

TEST_CASE ("the C API returns thumbnails and reports bad files", "[c-api][thumbnails]") {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "plain.3mf";
    threemfv::tests::write_package (path, cube_package ());

    auto length = std::size_t {0};
    char *error = nullptr;
    auto *png   = tmfv_thumbnail_png (path.string ().c_str (), 0, 32, &length, &error);
    REQUIRE (png != nullptr);
    REQUIRE (error == nullptr);
    REQUIRE (length > 8);
    tmfv_buffer_free (png);

    auto *missing = tmfv_thumbnail_png (
        (directory.path () / "gone.3mf").string ().c_str (), 0, 32, &length, &error);
    REQUIRE (missing == nullptr);
    REQUIRE (error != nullptr);
    tmfv_string_free (error);
}

TEST_CASE ("rendered file thumbnails show the first plate", "[thumbnails]") {
    auto directory                            = threemfv::tests::temporary_directory {};
    auto path                                 = directory.path () / "plates.3mf";
    auto entries                              = cube_package ();
    entries["Metadata/model_settings.config"] = R"(<config>
      <plate><metadata key="plater_id" value="1"/>
        <model_instance><metadata key="object_id" value="1"/><metadata key="instance_id" value="0"/></model_instance></plate>
      <plate><metadata key="plater_id" value="2"/>
        <model_instance><metadata key="object_id" value="2"/><metadata key="instance_id" value="0"/></model_instance></plate>
    </config>)";
    threemfv::tests::write_package (path, entries);

    auto first_plate = threemfv::thumbnails::rendered_thumbnail (path, 1, 48);
    auto file        = threemfv::thumbnails::rendered_thumbnail (path, 0, 48);

    REQUIRE (file == first_plate);
}
