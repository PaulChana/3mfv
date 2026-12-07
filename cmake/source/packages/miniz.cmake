function (threemfv_add_miniz)
  threemfv_print_cpm_notice ("Adding package miniz 3.0.2")
  threemfv_save_cmake_log_level ()

  cpmaddpackage (
    NAME
    miniz
    VERSION
    3.0.2
    URL
    https://github.com/richgel999/miniz/releases/download/3.0.2/miniz-3.0.2.zip
    URL_HASH
    SHA256=ada38db0b703a56d3dd6d57bf84a9c5d664921d870d8fea4db153979fb5332c5
    DOWNLOAD_ONLY
    YES)

  add_library (miniz STATIC ${miniz_SOURCE_DIR}/miniz.c)
  target_include_directories (miniz SYSTEM PUBLIC ${miniz_SOURCE_DIR})
  target_compile_definitions (miniz PUBLIC MINIZ_NO_ZLIB_COMPATIBLE_NAMES)

  threemfv_restore_cmake_log_level ()
endfunction ()
