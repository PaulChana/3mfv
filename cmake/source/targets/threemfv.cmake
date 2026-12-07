function (threemfv_add_target_lib)
  threemfv_print_target_notice ("Adding 3mfv-lib")

  set (THREEMFV_SOURCES)

  set (
    SOURCE_DIRS
    ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv/api
    ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv/archive
    ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv/model
    ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv/plates
    ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv/scene
    ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv/thumbnails)

  foreach (DIR IN LISTS SOURCE_DIRS)
    file (GLOB CPP_FILES CONFIGURE_DEPENDS ${DIR}/*.cpp)
    file (GLOB MM_FILES CONFIGURE_DEPENDS ${DIR}/*.mm)
    file (GLOB H_FILES CONFIGURE_DEPENDS ${DIR}/*.h)
    list (
      APPEND
      THREEMFV_SOURCES
      ${CPP_FILES}
      ${MM_FILES}
      ${H_FILES})
  endforeach ()

  add_library (3mfv-lib ${THREEMFV_SOURCES})
  set_common_properties (3mfv-lib)

  target_compile_options (3mfv-lib PRIVATE -fno-omit-frame-pointer)

  target_compile_definitions (
    3mfv-lib
    PRIVATE THREEMFV_APPLICATION_VERSION="${THREEMFV_APPLICATION_VERSION}")

  target_compile_options (3mfv-lib
                          PRIVATE $<$<COMPILE_LANGUAGE:OBJCXX>:-fobjc-arc>)

  set_target_properties (fast_float nlohmann_json PROPERTIES SYSTEM TRUE)

  target_link_libraries (3mfv-lib PUBLIC nlohmann_json PRIVATE miniz pugixml
                                                               fast_float)

  target_include_directories (
    3mfv-lib PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/source/threemfv ${SOURCE_DIRS}
                    ${CMAKE_BINARY_DIR})
endfunction ()
