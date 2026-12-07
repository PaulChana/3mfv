function (threemfv_read_application_version)
  set (TAURI_CONFIG
       "${CMAKE_CURRENT_SOURCE_DIR}/frontend/src-tauri/tauri.conf.json")
  set_property (DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS
                                          "${TAURI_CONFIG}")
  file (READ "${TAURI_CONFIG}" TAURI_CONFIG_CONTENTS)
  string (
    JSON
    VERSION
    GET
    "${TAURI_CONFIG_CONTENTS}"
    version)

  if (NOT VERSION MATCHES
      "^([0-9]+\\.[0-9]+\\.[0-9]+)(-(alpha|beta)\\.[0-9]+)?$")
    message (
      FATAL_ERROR "'${VERSION}' in ${TAURI_CONFIG} is not a recognised version")
  endif ()

  set (THREEMFV_APPLICATION_VERSION "${VERSION}" PARENT_SCOPE)
  set (THREEMFV_APPLICATION_VERSION_NUMBER "${CMAKE_MATCH_1}" PARENT_SCOPE)
endfunction ()
