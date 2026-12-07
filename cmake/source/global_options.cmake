set (CMAKE_XCODE_GENERATE_SCHEME ON CACHE BOOL INTERNAL FORCE)
if (NOT DEFINED CMAKE_OSX_ARCHITECTURES)
  set (CMAKE_OSX_ARCHITECTURES "arm64"
       CACHE STRING "macOS universal binary architecture defines")
endif ()
if (NOT DEFINED CMAKE_OSX_DEPLOYMENT_TARGET)
  set (CMAKE_OSX_DEPLOYMENT_TARGET "14.0" CACHE STRING "Minimum macOS version")
endif ()

cmake_policy (SET CMP0148 OLD)
cmake_policy (SET CMP0091 NEW)
set (CMAKE_POLICY_DEFAULT_CMP0148 OLD)
set (CMAKE_POLICY_DEFAULT_CMP0091 NEW)

set (CMAKE_VERBOSE_MAKEFILE OFF)

set (CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
set (MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

set_property (GLOBAL PROPERTY USE_FOLDERS ON)

set (CMAKE_CXX_STANDARD_REQUIRED ON)
set (CMAKE_CXX_STANDARD 20)

set (CMAKE_C_STANDARD_REQUIRED ON)
set (CMAKE_C_STANDARD 99)

if (CMAKE_BUILD_TYPE MATCHES "Debug")
  add_compile_options (-DDEBUG=1)
  add_compile_definitions (DEBUG=1)
else ()
  add_compile_options (-DNDEBUG=1)
  add_compile_definitions (NDEBUG=1)
  set (threemfv_macro_prefix_map "-fmacro-prefix-map=${CMAKE_SOURCE_DIR}/=")
  add_compile_options (
    "$<$<NOT:$<C_COMPILER_ID:MSVC>>:$<$<PLATFORM_ID:Windows>:/clang:>${threemfv_macro_prefix_map}>"
  )
endif ()
