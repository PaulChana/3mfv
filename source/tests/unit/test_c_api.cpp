#include "string_result.h"
#include "threemfv_api.h"

#include <catch2/catch_test_macros.hpp>
#include <string>

TEST_CASE ("the version matches the application version", "[c-api]") {
    REQUIRE (std::string {tmfv_version ()} == THREEMFV_APPLICATION_VERSION);
}

TEST_CASE ("copied strings are freed by the api", "[c-api]") {
    auto *copy = threemfv::api::copy_string ("plate");

    REQUIRE (std::string {copy} == "plate");
    tmfv_string_free (copy);
}
