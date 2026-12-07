function (set_common_properties TARGET)
  set (
    COMMON_WARNINGS
    -Wall
    -Wextra
    -Wpedantic
    -Wconversion
    -Wsign-conversion
    -Wcast-align
    -Wcast-qual
    -Wshadow
    -Wnon-virtual-dtor
    -Wdelete-non-virtual-dtor
    -Wsuggest-override
    -Woverloaded-virtual
    -Wnull-dereference
    -Wuninitialized
    -Wreorder
    -Wstrict-aliasing
    -Wstrict-overflow
    -Wunreachable-code
    -Wfloat-equal
    -Wundef)

  set (GCC_WARNINGS -Wuseless-cast -Wlogical-op -Wduplicated-cond)

  set (CLANG_CL_COMMON_WARNINGS ${COMMON_WARNINGS})
  list (TRANSFORM CLANG_CL_COMMON_WARNINGS REPLACE "^-Wall$" "/clang:-Wall")

  set (
    CLANG_WARNINGS
    -Wused-but-marked-unused
    -Wzero-as-null-pointer-constant
    -Wreserved-id-macro
    -Wcomma
    -Wdocumentation)

  set (
    MSVC_WARNINGS
    /W4
    /permissive-
    /w14242
    /w14254
    /w14263
    /w14265
    /w14287
    /we4018
    /we4244
    /we4265
    /we4305
    /we4389
    /we4456
    /we4458
    /we4668
    /we4700
    /WX)

  set_target_properties (${TARGET} PROPERTIES CXX_STANDARD 20 CXX_EXTENSIONS
                                                              OFF)
  set_target_properties (${TARGET} PROPERTIES RUNTIME_OUTPUT_DIRECTORY
                                              ${THREEMFV_RUNTIME_OUTPUT_DIR})

  if (MSVC AND CMAKE_CXX_COMPILER_ID MATCHES "Clang")
    target_compile_options (
      ${TARGET}
      PRIVATE $<IF:$<CONFIG:Debug>,/Od,/O2>
              $<IF:$<CONFIG:Debug>,-DDEBUG,-DNDEBUG>
              $<$<CONFIG:Release>:-DRELEASE>
              -fcolor-diagnostics
              ${CLANG_CL_COMMON_WARNINGS}
              ${CLANG_WARNINGS}
              -Werror)
    target_compile_definitions (
      ${TARGET} PRIVATE _CRT_SECURE_NO_WARNINGS _CRT_NONSTDC_NO_WARNINGS
                        _USE_MATH_DEFINES NOMINMAX)
    target_link_options (${TARGET} PRIVATE $<$<CONFIG:Release>:/DEBUG:FULL>)
  elseif (WIN32)
    target_compile_options (${TARGET} PRIVATE $<IF:$<CONFIG:Debug>,/Od,/Ox>
                                              $<$<CONFIG:Release>:/O2> /MP)
    target_compile_options (${TARGET} PRIVATE ${MSVC_WARNINGS})
    target_link_options (${TARGET} PRIVATE $<$<CONFIG:Release>:/MAP>
                         $<$<CONFIG:Release>:/DEBUG:FULL>)
  else ()
    target_compile_options (
      ${TARGET}
      PRIVATE -Werror -fcolor-diagnostics
              $<IF:$<CONFIG:Debug>,-DDEBUG,-DNDEBUG>
              $<$<CONFIG:Release>:-DRELEASE>)

    target_compile_options (${TARGET} PRIVATE $<$<CONFIG:Debug>:-g -O0
                                              -fno-omit-frame-pointer>)

    if (CMAKE_CXX_COMPILER_ID MATCHES "Clang")
      target_compile_options (${TARGET} PRIVATE ${COMMON_WARNINGS}
                                                ${CLANG_WARNINGS} -Werror)
    elseif (CMAKE_CXX_COMPILER_ID STREQUAL "GNU")
      target_compile_options (${TARGET} PRIVATE ${COMMON_WARNINGS}
                                                ${GCC_WARNINGS} -Werror)
    endif ()
  endif ()

endfunction ()
