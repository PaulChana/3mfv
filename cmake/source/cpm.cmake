set (CPM_USE_LOCKING TRUE)

function (threemfv_download_cpm)

  set (CPM_DOWNLOAD_VERSION "0.38.3")
  set (CPM_EXPECTED_HASH
       "cc155ce02e7945e7b8967ddfaff0b050e958a723ef7aad3766d368940cb15494")
  set (
    CPM_DOWNLOAD_LOCATION
    "${CMAKE_SOURCE_DIR}/${CPM_ROOT_DIR}/${CPM_SOURCE_CACHE_SUBDIR}/cpm/CPM_${CPM_DOWNLOAD_VERSION}.cmake"
    CACHE STRING "CPM source dir" FORCE)
  set (ENV{CPM_SOURCE_CACHE}
       "${CMAKE_SOURCE_DIR}/${CPM_ROOT_DIR}/${CPM_SOURCE_CACHE_SUBDIR}")
  set (CPM_SOURCE_CACHE
       "${CMAKE_SOURCE_DIR}/${CPM_ROOT_DIR}/${CPM_SOURCE_CACHE_SUBDIR}"
       CACHE STRING "CPM source dir" FORCE)

  get_filename_component (CPM_DOWNLOAD_LOCATION ${CPM_DOWNLOAD_LOCATION}
                          ABSOLUTE)

  threemfv_print_verbose_cpm_notice (
    "Downloading CPM.cmake to ${CPM_DOWNLOAD_LOCATION}")

  if (NOT (EXISTS ${CPM_DOWNLOAD_LOCATION}))
    file (
      DOWNLOAD
      https://github.com/cpm-cmake/CPM.cmake/releases/download/v${CPM_DOWNLOAD_VERSION}/CPM.cmake
      ${CPM_DOWNLOAD_LOCATION}
      EXPECTED_HASH SHA256=${CPM_EXPECTED_HASH})
  else ()
    threemfv_print_debug_cpm_notice (
      "CPM already exists in ${CPM_DOWNLOAD_LOCATION}")
  endif ()
endfunction ()

function (threemfv_lock_cpm_cache)
  if (CPM_SOURCE_CACHE)
    file (LOCK "${CMAKE_SOURCE_DIR}/${CPM_ROOT_DIR}/${CPM_SOURCE_CACHE_SUBDIR}"
          DIRECTORY GUARD FILE)
  endif ()
endfunction ()

function (threemfv_unlock_cpm_cache)
  if (CPM_SOURCE_CACHE)
    file (LOCK "${CMAKE_SOURCE_DIR}/${CPM_ROOT_DIR}/${CPM_SOURCE_CACHE_SUBDIR}"
          DIRECTORY GUARD FILE RELEASE)
  endif ()
endfunction ()

function (threemfv_prepare_cpm)
  threemfv_detect_cpm_root_dir ()
  threemfv_detect_cpm_sub_dir ()
  threemfv_download_cpm ()
  include (${CPM_DOWNLOAD_LOCATION})
endfunction ()
