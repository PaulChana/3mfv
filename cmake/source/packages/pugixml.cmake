function (threemfv_add_pugixml)
  threemfv_print_cpm_notice ("Adding package gh:zeux/pugixml@1.14")
  threemfv_save_cmake_log_level ()

  cpmaddpackage (
    NAME
    pugixml
    GITHUB_REPOSITORY
    zeux/pugixml
    VERSION
    1.14
    DOWNLOAD_ONLY
    YES)

  add_library (pugixml STATIC ${pugixml_SOURCE_DIR}/src/pugixml.cpp)
  target_include_directories (pugixml SYSTEM PUBLIC ${pugixml_SOURCE_DIR}/src)
  set_target_properties (pugixml PROPERTIES CXX_STANDARD 20)

  threemfv_restore_cmake_log_level ()
endfunction ()
