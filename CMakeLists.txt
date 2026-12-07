cmake_minimum_required (VERSION 3.20 FATAL_ERROR)

include (cmake/source/common_properties.cmake)
include (cmake/source/cpm.cmake)
include (cmake/source/global_includes.cmake)
include (cmake/source/global_options.cmake)
include (cmake/source/log_saver.cmake)
include (cmake/source/options.cmake)
include (cmake/source/package_manager.cmake)
include (cmake/source/paths.cmake)
include (cmake/source/print.cmake)
include (cmake/source/sanitizers.cmake)
include (cmake/source/string_utils.cmake)
include (cmake/source/targets/quicklook.cmake)
include (cmake/source/targets/threemfv.cmake)
include (cmake/source/targets/tests.cmake)
include (cmake/source/targets/unit_tests.cmake)
include (cmake/source/version.cmake)
include (cmake/source/warning_saver.cmake)

threemfv_read_application_version ()

project (threemfv VERSION ${THREEMFV_APPLICATION_VERSION_NUMBER} LANGUAGES C
                                                                           CXX)

enable_language (OBJC OBJCXX)

enable_testing ()
include (CTest)

threemfv_print_build_notice (
  "This is a ${CMAKE_BUILD_TYPE} build targetting macOS ${CMAKE_OSX_DEPLOYMENT_TARGET} / ${CMAKE_OSX_ARCHITECTURES}"
)

threemfv_enable_sanitizers ()

threemfv_prepare_cpm ()
threemfv_add_packages ()

threemfv_add_target_lib ()
threemfv_add_quicklook ()
if (THREEMFV_ENABLE_TESTS)
  threemfv_add_tests ()
endif ()
