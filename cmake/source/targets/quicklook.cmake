if (NOT "$ENV{APPLE_SIGNING_IDENTITY}" STREQUAL "")
  set (THREEMFV_CODESIGN_IDENTITY "$ENV{APPLE_SIGNING_IDENTITY}")
elseif (NOT DEFINED THREEMFV_CODESIGN_IDENTITY)
  set (THREEMFV_CODESIGN_IDENTITY "-")
endif ()

function (
  threemfv_add_quicklook_extension
  TARGET
  KIND
  DISPLAY_NAME
  PRINCIPAL)
  set (QUICKLOOK_DIR ${CMAKE_CURRENT_SOURCE_DIR}/source/quicklook)
  set (EXTENSION_EXECUTABLE "${DISPLAY_NAME}")
  set (EXTENSION_IDENTIFIER "com.escapementaudio.3mfv.${KIND}")
  set (PLIST ${CMAKE_CURRENT_BINARY_DIR}/quicklook/${KIND}/Info.plist)
  configure_file (${QUICKLOOK_DIR}/${KIND}/Info.plist.in ${PLIST} @ONLY)

  file (
    GLOB
    SOURCES
    CONFIGURE_DEPENDS
    ${QUICKLOOK_DIR}/${KIND}/*.mm
    ${QUICKLOOK_DIR}/${KIND}/*.h)
  if (KIND STREQUAL "preview")
    file (
      GLOB
      SHARED_SOURCES
      CONFIGURE_DEPENDS
      ${QUICKLOOK_DIR}/shared/*.mm
      ${QUICKLOOK_DIR}/shared/*.h)
    list (APPEND SOURCES ${SHARED_SOURCES})
    file (GLOB LOCALISATIONS CONFIGURE_DEPENDS
          ${QUICKLOOK_DIR}/resources/*.lproj/Localizable.strings)
    foreach (STRINGS IN LISTS LOCALISATIONS)
      get_filename_component (LPROJ ${STRINGS} DIRECTORY)
      get_filename_component (LPROJ ${LPROJ} NAME)
      set_source_files_properties (${STRINGS} PROPERTIES MACOSX_PACKAGE_LOCATION
                                                         "Resources/${LPROJ}")
    endforeach ()
    list (APPEND SOURCES ${LOCALISATIONS})
  endif ()

  add_executable (${TARGET} MACOSX_BUNDLE ${SOURCES})
  set_common_properties (${TARGET})
  set_target_properties (
    ${TARGET}
    PROPERTIES OUTPUT_NAME "${DISPLAY_NAME}" BUNDLE_EXTENSION appex
               MACOSX_BUNDLE_INFO_PLIST ${PLIST}
               XCODE_PRODUCT_TYPE com.apple.product-type.app-extension)
  target_include_directories (${TARGET} PRIVATE ${QUICKLOOK_DIR}/shared)
  target_compile_options (${TARGET} PRIVATE -fobjc-arc -fapplication-extension
                                            -Wno-zero-as-null-pointer-constant)
  target_link_options (
    ${TARGET}
    PRIVATE
    -fapplication-extension
    -e
    _NSExtensionMain)
  target_link_libraries (
    ${TARGET} PRIVATE 3mfv-lib "-framework Foundation" "-framework AppKit"
                      "-framework ${PRINCIPAL}")

  if (THREEMFV_CODESIGN_IDENTITY STREQUAL "-")
    set (TIMESTAMP --timestamp=none)
  else ()
    set (TIMESTAMP --timestamp)
  endif ()

  add_custom_command (
    TARGET ${TARGET} POST_BUILD
    COMMAND codesign --force --sign "${THREEMFV_CODESIGN_IDENTITY}" --options
            runtime ${TIMESTAMP} --entitlements
            ${QUICKLOOK_DIR}/${KIND}/${KIND}.entitlements
            "$<TARGET_BUNDLE_DIR:${TARGET}>" VERBATIM)
endfunction ()

function (threemfv_add_quicklook)
  threemfv_print_target_notice ("Adding the Quick Look extensions")
  threemfv_add_quicklook_extension (3mfv-thumbnail thumbnail "3mfv Thumbnail"
                                    QuickLookThumbnailing)
  threemfv_add_quicklook_extension (3mfv-preview preview "3mfv Preview"
                                    QuickLookUI)
  target_link_libraries (3mfv-preview PRIVATE "-framework SceneKit")
  target_link_libraries (3mfv-thumbnail PRIVATE "-framework ImageIO"
                                                "-framework CoreGraphics")
  add_custom_target (3mfv-quicklook DEPENDS 3mfv-thumbnail 3mfv-preview)
endfunction ()
