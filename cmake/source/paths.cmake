include (cmake/source/print.cmake)

function (threemfv_detect_cpm_root_dir)
  if (NOT DEFINED CPM_ROOT_DIR OR "${CPM_ROOT_DIR}" STREQUAL "")
    threemfv_print_debug_cpm_notice (
      "CPM_ROOT_DIR Not set, detected cmake/generated/dependencies")
    set (CPM_ROOT_DIR "cmake/generated/dependencies"
         CACHE PATH "Path to the CPM root directory")
  endif ()
endfunction ()

function (threemfv_detect_cpm_sub_dir)
  threemfv_print_verbose_cpm_notice (
    "CPM_SUB_DIR Detector → ${CMAKE_SYSTEM_NAME}, ${CMAKE_HOST_SYSTEM_NAME}")
  if (NOT DEFINED CPM_SOURCE_CACHE_SUBDIR OR "${CPM_SOURCE_CACHE_SUBDIR}"
                                             STREQUAL "")
    if (CMAKE_SYSTEM_NAME STREQUAL "iOS")
      threemfv_print_debug_cpm_notice (
        "CPM_SOURCE_CACHE_SUBDIR Not set, detected iOS")
      set (CPM_SOURCE_CACHE_SUBDIR "ios" CACHE PATH "Path to the CPM subdir")

    elseif (CMAKE_SYSTEM_NAME STREQUAL "Darwin" OR CMAKE_HOST_SYSTEM_NAME
                                                   STREQUAL "Darwin")
      threemfv_print_debug_cpm_notice (
        "CPM_SOURCE_CACHE_SUBDIR Not set, detected macOS")
      set (CPM_SOURCE_CACHE_SUBDIR "macOS" CACHE PATH "Path to the CPM subdir")
    elseif (ANDROID OR CMAKE_SYSTEM_NAME STREQUAL "Android")
      threemfv_print_debug_cpm_notice (
        "CPM_SOURCE_CACHE_SUBDIR Not set, detected Android")
      set (CPM_SOURCE_CACHE_SUBDIR "android" CACHE PATH
                                                   "Path to the CPM subdir")
    elseif (WIN32)
      threemfv_print_debug_cpm_notice (
        "CPM_SOURCE_CACHE_SUBDIR Not set, detected windows")
      set (CPM_SOURCE_CACHE_SUBDIR "windows" CACHE PATH
                                                   "Path to the CPM subdir")
    elseif (UNIX)
      threemfv_print_debug_cpm_notice (
        "CPM_SOURCE_CACHE_SUBDIR Not set, detected unix")
      set (CPM_SOURCE_CACHE_SUBDIR "unix" CACHE PATH "Path to the CPM subdir")
    else ()
      threemfv_print_fatal_cpm_notice (
        "CPM_SOURCE_CACHE_SUBDIR not defined because we dont know what platform this is"
      )
    endif ()
  endif ()
endfunction ()
