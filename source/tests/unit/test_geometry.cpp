#include "geometry.h"
#include "model.h"
#include "plate_layout.h"

#include <catch2/catch_approx.hpp>
#include <catch2/catch_test_macros.hpp>

TEST_CASE ("transforms parse the twelve 3MF matrix values", "[geometry]") {
    auto parsed = threemfv::model::transform::parse ("1 0 0 0 1 0 0 0 1 10 20 30");

    REQUIRE (parsed.has_value ());
    auto moved = parsed->apply ({1.0f, 2.0f, 3.0f});
    REQUIRE (moved.x == Catch::Approx (11.0f));
    REQUIRE (moved.y == Catch::Approx (22.0f));
    REQUIRE (moved.z == Catch::Approx (33.0f));
}

TEST_CASE ("a transform with too few values is rejected", "[geometry]") {
    REQUIRE_FALSE (threemfv::model::transform::parse ("1 0 0").has_value ());
}

TEST_CASE ("transforms compose inner first", "[geometry]") {
    auto quarter_turn = *threemfv::model::transform::parse ("0 1 0 -1 0 0 0 0 1 0 0 0");
    auto shift        = threemfv::model::transform::translation (5.0, 0.0, 0.0);

    auto point = quarter_turn.then (shift).apply ({1.0f, 0.0f, 0.0f});

    REQUIRE (point.x == Catch::Approx (5.0f));
    REQUIRE (point.y == Catch::Approx (1.0f));
}

TEST_CASE ("a mirroring transform has a negative determinant", "[geometry]") {
    auto mirror = *threemfv::model::transform::parse ("-1 0 0 0 1 0 0 0 1 0 0 0");

    REQUIRE (mirror.determinant () < 0.0);
    REQUIRE (threemfv::model::transform::identity ().determinant () > 0.0);
}

TEST_CASE ("colours parse with and without alpha", "[geometry]") {
    auto opaque      = threemfv::model::parse_colour ("#8E9089");
    auto translucent = threemfv::model::parse_colour ("#ff000080");

    REQUIRE (opaque.has_value ());
    REQUIRE (threemfv::model::to_hex (*opaque) == "#8e9089");
    REQUIRE (translucent->a == 128);
    REQUIRE_FALSE (threemfv::model::parse_colour ("red").has_value ());
}

TEST_CASE ("beds are read from printable area points", "[plates]") {
    auto bed = threemfv::plates::bed_from_points ({"0x0", "256x0", "256x256", "0x256"});

    REQUIRE (bed.has_value ());
    REQUIRE (bed->width == Catch::Approx (256.0));
    REQUIRE (bed->depth == Catch::Approx (256.0));
    REQUIRE_FALSE (threemfv::plates::bed_from_points ({"0x0"}).has_value ());
}

TEST_CASE ("plates are laid out in a near square grid", "[plates]") {
    REQUIRE (threemfv::plates::plate_columns (1) == 1);
    REQUIRE (threemfv::plates::plate_columns (2) == 2);
    REQUIRE (threemfv::plates::plate_columns (4) == 2);
    REQUIRE (threemfv::plates::plate_columns (5) == 3);
}
