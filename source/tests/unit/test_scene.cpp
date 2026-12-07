#include "scene.h"
#include "test_support.h"
#include "threemfv_model.h"

#include <algorithm>
#include <catch2/catch_approx.hpp>
#include <catch2/catch_test_macros.hpp>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <nlohmann/json.hpp>

namespace {

struct loaded_scene {
    nlohmann::json summary;
    threemfv::scene::scene scene;
};

loaded_scene load (const std::map<std::string, std::string> &entries) {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "fixture.3mf";
    threemfv::tests::write_package (path, entries);
    auto scene = threemfv::scene::load_scene (path);
    return {nlohmann::json::parse (scene.summary_json), std::move (scene)};
}

std::map<std::string, std::string> package (const std::string &model) {
    return {{"_rels/.rels", threemfv::tests::root_relationships}, {"3D/3dmodel.model", model}};
}

float min_x (const nlohmann::json &part) {
    return part["bounds"]["min"][0].get<float> ();
}

}

TEST_CASE ("a single mesh is placed by its build item", "[scene]") {
    auto loaded = load (package (threemfv::tests::model_xml (
        threemfv::tests::cube_object (1, 10.0, "name=\"Cube\""),
        R"(<item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 50 0"/>)")));

    const auto &parts = loaded.summary["parts"];
    REQUIRE (parts.size () == 1);
    REQUIRE (parts[0]["name"] == "Cube");
    REQUIRE (parts[0]["vertexCount"] == 8);
    REQUIRE (parts[0]["indexCount"] == 36);
    REQUIRE (min_x (parts[0]) == Catch::Approx (100.0f));
    REQUIRE (loaded.scene.positions.size () == 24);
    REQUIRE (loaded.scene.indices.size () == 36);
    REQUIRE (loaded.summary["application"] == "Test Slicer");
    REQUIRE (loaded.summary["title"] == "Fixture");
}

TEST_CASE ("files without slicer settings have one plate and no bed", "[scene]") {
    auto loaded = load (package (threemfv::tests::model_xml (
        threemfv::tests::cube_object (1, 10.0) + threemfv::tests::cube_object (2, 5.0),
        R"(<item objectid="1"/><item objectid="2"/>)")));

    REQUIRE (loaded.summary["bed"].is_null ());
    REQUIRE (loaded.summary["plates"].size () == 1);
    REQUIRE (loaded.summary["plates"][0]["items"] == nlohmann::json::array ({0, 1}));
    REQUIRE (loaded.summary["parts"][0]["colour"] == "#b4b8bc");
}

TEST_CASE ("vertices are converted to millimetres", "[scene]") {
    auto loaded = load (package (threemfv::tests::model_xml (
        threemfv::tests::cube_object (1, 1.0), R"(<item objectid="1"/>)", R"(unit="inch")")));

    REQUIRE (loaded.summary["parts"][0]["bounds"]["max"][0].get<float> () == Catch::Approx (25.4f));
}

TEST_CASE ("components are placed by their own and their parent's transforms", "[scene]") {
    auto loaded = load (package (threemfv::tests::model_xml (
        threemfv::tests::cube_object (1, 10.0) +
            R"(<object id="2" type="model" name="Pair"><components>
                 <component objectid="1"/>
                 <component objectid="1" transform="1 0 0 0 1 0 0 0 1 20 0 0"/>
               </components></object>)",
        R"(<item objectid="2" transform="1 0 0 0 1 0 0 0 1 5 0 0"/>)")));

    const auto &parts = loaded.summary["parts"];
    REQUIRE (parts.size () == 2);
    REQUIRE (min_x (parts[0]) == Catch::Approx (5.0f));
    REQUIRE (min_x (parts[1]) == Catch::Approx (25.0f));
    REQUIRE (parts[0]["name"] == "Pair");
    REQUIRE (loaded.summary["items"][0]["bounds"]["max"][0].get<float> () == Catch::Approx (35.0f));
}

TEST_CASE ("mirrored components keep their triangles facing outwards", "[scene]") {
    auto loaded = load (package (threemfv::tests::model_xml (
        threemfv::tests::cube_object (1, 10.0),
        R"(<item objectid="1" transform="-1 0 0 0 1 0 0 0 1 0 0 0"/>)")));

    REQUIRE (loaded.scene.indices[0] == 0);
    REQUIRE (loaded.scene.indices[1] == 1);
    REQUIRE (loaded.scene.indices[2] == 2);
}

TEST_CASE ("objects in other model files are loaded through the production extension", "[scene]") {
    auto entries = package (threemfv::tests::model_xml (
        R"(<object id="2" type="model"><components>
             <component p:path="/3D/Objects/object_1.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>
           </components></object>)",
        R"(<item objectid="2"/>)",
        R"(requiredextensions="p")"));
    entries["3D/Objects/object_1.model"] =
        threemfv::tests::model_xml (threemfv::tests::cube_object (1, 4.0), "");

    auto loaded = load (entries);

    REQUIRE (loaded.summary["parts"].size () == 1);
    REQUIRE (loaded.summary["parts"][0]["bounds"]["max"][2].get<float> () == Catch::Approx (4.0f));
}

TEST_CASE ("base material colours are used for objects", "[scene]") {
    auto loaded = load (package (threemfv::tests::model_xml (
        R"(<basematerials id="5"><base name="Red" displaycolor="#FF0000"/><base name="Blue" displaycolor="#0000FF"/></basematerials>)" +
            threemfv::tests::cube_object (1, 10.0, R"(pid="5" pindex="1")"),
        R"(<item objectid="1"/>)")));

    REQUIRE (loaded.summary["parts"][0]["colour"] == "#0000ff");
}

TEST_CASE ("the root model is found through the package relationships", "[scene]") {
    auto loaded = load (
        {{"_rels/.rels",
          R"(<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
               <Relationship Target="/3D/main.model" Id="r" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
               <Relationship Target="/Metadata/thumbnail.png" Id="t" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>
             </Relationships>)"},
         {"3D/main.model",
          threemfv::tests::model_xml (threemfv::tests::cube_object (1, 1.0),
                                      R"(<item objectid="1"/>)")},
         {"Metadata/thumbnail.png", "png"}});

    REQUIRE (loaded.summary["parts"].size () == 1);
    REQUIRE (loaded.summary["thumbnail"] == "Metadata/thumbnail.png");
}

TEST_CASE ("slicer plates, names and filament colours are read", "[scene][plates]") {
    auto entries                              = package (threemfv::tests::model_xml (
        threemfv::tests::cube_object (1, 10.0) + threemfv::tests::cube_object (2, 10.0) +
            threemfv::tests::cube_object (3, 10.0),
        R"(<item objectid="1" transform="1 0 0 0 1 0 0 0 1 85 85 0"/>
           <item objectid="2" transform="1 0 0 0 1 0 0 0 1 301 85 0"/>
           <item objectid="3" transform="1 0 0 0 1 0 0 0 1 310 90 0"/>)"));
    entries["Metadata/model_settings.config"] = R"(<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="1"><metadata key="name" value="Base"/><metadata key="extruder" value="1"/></object>
  <object id="2"><metadata key="name" value="Lid"/><metadata key="extruder" value="2"/></object>
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value="Bottoms"/>
    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>
    <model_instance><metadata key="object_id" value="1"/><metadata key="instance_id" value="0"/></model_instance>
  </plate>
  <plate>
    <metadata key="plater_id" value="2"/>
    <model_instance><metadata key="object_id" value="2"/><metadata key="instance_id" value="0"/></model_instance>
  </plate>
</config>)";
    entries["Metadata/project_settings.config"] =
        R"({"printable_area": ["0x0", "180x0", "180x180", "0x180"], "filament_colour": ["#8E9089", "#000000"]})";
    entries["Metadata/plate_1.png"] = "png";
    entries["Metadata/plate_2.png"] = "png";

    auto loaded = load (entries);

    const auto &plates = loaded.summary["plates"];
    REQUIRE (plates.size () == 2);
    REQUIRE (plates[0]["name"] == "Bottoms");
    REQUIRE (plates[0]["origin"] == nlohmann::json::array ({0.0, 0.0}));
    REQUIRE (plates[1]["origin"][0].get<double> () == Catch::Approx (216.0));
    REQUIRE (plates[0]["items"] == nlohmann::json::array ({0}));
    REQUIRE (plates[1]["items"] == nlohmann::json::array ({1, 2}));
    REQUIRE (plates[0]["thumbnail"] == "Metadata/plate_1.png");
    REQUIRE (plates[1]["thumbnail"] == "Metadata/plate_2.png");
    REQUIRE (loaded.summary["bed"]["width"] == 180.0);

    const auto &parts = loaded.summary["parts"];
    REQUIRE (parts[0]["name"] == "Base");
    REQUIRE (parts[0]["colour"] == "#8e9089");
    REQUIRE (parts[1]["name"] == "Lid");
    REQUIRE (parts[1]["colour"] == "#000000");
    REQUIRE (parts[1]["plate"] == 2);
    REQUIRE (parts[2]["plate"] == 2);
}

TEST_CASE ("the C API reports files that are not 3MF packages", "[c-api]") {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "broken.3mf";
    {
        auto stream = std::ofstream {path};
        stream << "not a zip";
    }

    char *error = nullptr;
    auto *scene = tmfv_scene_load (path.string ().c_str (), &error);

    REQUIRE (scene == nullptr);
    REQUIRE (error != nullptr);
    REQUIRE (std::string {error}.find ("3MF") != std::string::npos);
    std::free (error);
}

TEST_CASE ("the C API exposes the summary and buffers", "[c-api]") {
    auto directory = threemfv::tests::temporary_directory {};
    auto path      = directory.path () / "cube.3mf";
    threemfv::tests::write_package (
        path,
        package (threemfv::tests::model_xml (threemfv::tests::cube_object (1, 2.0),
                                             R"(<item objectid="1"/>)")));

    char *error = nullptr;
    auto *scene = tmfv_scene_load (path.string ().c_str (), &error);

    REQUIRE (scene != nullptr);
    REQUIRE (error == nullptr);
    auto position_count = std::size_t {0};
    auto index_count    = std::size_t {0};
    REQUIRE (tmfv_scene_positions (scene, &position_count) != nullptr);
    REQUIRE (tmfv_scene_indices (scene, &index_count) != nullptr);
    REQUIRE (position_count == 24);
    REQUIRE (index_count == 36);
    REQUIRE (nlohmann::json::parse (tmfv_scene_summary_json (scene))["parts"].size () == 1);
    tmfv_scene_free (scene);
}

TEST_CASE ("every sample 3MF file loads", "[samples]") {
    const auto *directory = std::getenv ("THREEMFV_TEST_SAMPLES_DIR");
    if (directory == nullptr) {
        SKIP ("Set THREEMFV_TEST_SAMPLES_DIR to a folder of 3MF files");
    }
    auto count = 0;
    for (const auto &entry : std::filesystem::recursive_directory_iterator {directory}) {
        if (entry.path ().extension () != ".3mf") {
            continue;
        }
        INFO (entry.path ().string ());
        auto scene   = threemfv::scene::load_scene (entry.path ());
        auto summary = nlohmann::json::parse (scene.summary_json);
        REQUIRE_FALSE (summary["parts"].empty ());
        REQUIRE_FALSE (summary["plates"].empty ());
        for (const auto &plate : summary["plates"]) {
            REQUIRE_FALSE (plate["items"].empty ());
        }
        ++count;
    }
    REQUIRE (count > 0);
}
