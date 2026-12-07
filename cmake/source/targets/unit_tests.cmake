function (threemfv_add_target_unit_tests)
  threemfv_print_target_notice ("Adding unit tests")

  set (TEST_SOURCES)

  set (TEST_SOURCE_DIRS ${CMAKE_CURRENT_SOURCE_DIR}/source/tests/unit)

  foreach (DIR IN LISTS TEST_SOURCE_DIRS)
    file (GLOB CPP_FILES CONFIGURE_DEPENDS ${DIR}/*.cpp)
    file (GLOB H_FILES CONFIGURE_DEPENDS ${DIR}/*.h)
    list (APPEND TEST_SOURCES ${CPP_FILES} ${H_FILES})
  endforeach ()

  add_executable (3mfv-tests ${TEST_SOURCES})

  set_common_properties (3mfv-tests)
  target_compile_options (3mfv-tests PRIVATE -Wno-float-equal)
  target_link_libraries (3mfv-tests PRIVATE Catch2::Catch2WithMain 3mfv-lib
                                            miniz)
  target_compile_definitions (
    3mfv-tests
    PRIVATE THREEMFV_APPLICATION_VERSION="${THREEMFV_APPLICATION_VERSION}")
  target_include_directories (3mfv-tests PRIVATE ${TEST_SOURCE_DIRS})
endfunction ()
