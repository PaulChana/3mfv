macro (install)
  message (STATUS "Overriding install() to do nothing")
endmacro ()

function (threemfv_add_package PACKAGE_NAME)
  threemfv_print_cpm_notice ("Adding package ${PACKAGE_NAME}")
  threemfv_save_cmake_log_level ()

  cpmaddpackage (${PACKAGE_NAME})

  if (NOT DEFINED ${CPM_LAST_PACKAGE_NAME}_SOURCE_DIR)
    threemfv_restore_cmake_log_level ()
    cpmaddpackage (${PACKAGE_NAME})
    threemfv_print_fatal_cpm_notice ("Failed to add package: ${PACKAGE_NAME}")
    return ()
  endif ()

  set ("${CPM_LAST_PACKAGE_NAME}_DEPS_DIR"
       "${${CPM_LAST_PACKAGE_NAME}_SOURCE_DIR}"
       CACHE INTERNAL "${CPM_LAST_PACKAGE_NAME} Deps dir")

  threemfv_restore_cmake_log_level ()
  threemfv_print_debug_cpm_notice ("Package name is ${CPM_LAST_PACKAGE_NAME}")
endfunction ()

include (${CMAKE_CURRENT_LIST_DIR}/packages/miniz.cmake)
include (${CMAKE_CURRENT_LIST_DIR}/packages/pugixml.cmake)

function (threemfv_add_packages)
  threemfv_add_miniz ()
  threemfv_add_pugixml ()
  threemfv_add_package ("gh:fastfloat/fast_float@8.0.2")
  threemfv_add_package ("gh:nlohmann/json@3.11.3")

  if (THREEMFV_ENABLE_TESTS)
    threemfv_add_package ("gh:catchorg/Catch2@3.7.1")
  endif ()
endfunction ()
