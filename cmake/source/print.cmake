set (GENERATED_PRINT_FILE_DIR "${CMAKE_SOURCE_DIR}/cmake/generated/build")
set (GENERATED_PRINT_FUNCTIONS_FILE
     "${GENERATED_PRINT_FILE_DIR}/print_functions.cmake")

file (MAKE_DIRECTORY "${GENERATED_PRINT_FILE_DIR}")
file (WRITE "${GENERATED_PRINT_FUNCTIONS_FILE}" "")

string (ASCII 27 RESET_COLOUR_CODE)

set (RED "31")
set (GREEN "32")
set (YELLOW "33")
set (BLUE "34")
set (MAGENTA "35")
set (CYAN "36")
set (GREY "90")
set (ORANGE "38;5;208")
set (PINK "38;5;205")
set (TEAL "38;5;30")
set (LIME "38;5;118")
set (VIOLET "38;5;129")
set (TAN "38;5;180")
set (AQUA "38;5;87")

set (BRIGHT_RED "91")
set (BRIGHT_GREEN "92")
set (BRIGHT_YELLOW "93")
set (BRIGHT_BLUE "94")
set (BRIGHT_MAGENTA "95")
set (BRIGHT_CYAN "96")
set (BRIGHT_ORANGE "38;5;214")
set (BRIGHT_PINK "38;5;213")
set (BRIGHT_TEAL "38;5;44")
set (BRIGHT_LIME "38;5;154")
set (BRIGHT_VIOLET "38;5;135")
set (BRIGHT_TAN "38;5;223")
set (BRIGHT_AQUA "38;5;123")

set (
  ALL_BASE_COLOURS
  RED
  GREEN
  YELLOW
  BLUE
  MAGENTA
  CYAN
  GREY
  ORANGE
  PINK
  TEAL
  LIME
  VIOLET
  TAN
  AQUA
  BRIGHT_RED
  BRIGHT_GREEN
  BRIGHT_YELLOW
  BRIGHT_BLUE
  BRIGHT_MAGENTA
  BRIGHT_CYAN
  BRIGHT_ORANGE
  BRIGHT_PINK
  BRIGHT_TEAL
  BRIGHT_LIME
  BRIGHT_VIOLET
  BRIGHT_TAN
  BRIGHT_AQUA)
set (
  ALL_BRIGHT_COLOURS
  BRIGHT_RED
  BRIGHT_GREEN
  BRIGHT_YELLOW
  BRIGHT_BLUE
  BRIGHT_MAGENTA
  BRIGHT_CYAN
  BRIGHT_ORANGE
  BRIGHT_PINK
  BRIGHT_TEAL
  BRIGHT_LIME
  BRIGHT_VIOLET
  BRIGHT_TAN
  BRIGHT_AQUA)

function (threemfv_print MESSAGE_TYPE PRINTABLE COLOUR)
  message (
    ${MESSAGE_TYPE}
    "${RESET_COLOUR_CODE}[1;${COLOUR}m${PRINTABLE}${RESET_COLOUR_CODE}[m")
endfunction ()

macro (generate_threemfv_print_functions COLOR_VAR)
  string (TOLOWER "${COLOR_VAR}" COLOR_NAME)
  set (output "")

  foreach (level IN ITEMS STATUS VERBOSE DEBUG FATAL)
    string (TOLOWER "${level}" level_lower)

    if (level STREQUAL "STATUS")
      set (func_name "threemfv_print_in_${COLOR_NAME}")
    else ()
      set (func_name "threemfv_print_${level_lower}_in_${COLOR_NAME}")
    endif ()

    string (APPEND output "function(${func_name} PRINTABLE)
  threemfv_print(${level} \"\${PRINTABLE}\" \"\${${COLOR_VAR}}\")
endfunction()\n\n")
  endforeach ()

  file (APPEND "${GENERATED_PRINT_FUNCTIONS_FILE}" "${output}")
endmacro ()

macro (generate_threemfv_notice_functions TYPE_LABEL DISPLAY_LABEL COLOUR_VAR)
  string (TOLOWER "${TYPE_LABEL}" TYPE_NAME)
  string (TOLOWER "${COLOUR_VAR}" COLOUR_NAME)
  string (LENGTH "${DISPLAY_LABEL}" DISPLAY_LEN)
  math (EXPR PAD_LEN "7 - ${DISPLAY_LEN}")
  string (REPEAT " " ${PAD_LEN} PAD)

  set (output "")

  string (APPEND output
          "function(threemfv_print_fatal_${TYPE_NAME}_notice PRINTABLE)
  threemfv_print_fatal_in_red(\"[${DISPLAY_LABEL}]${PAD}→ \${PRINTABLE}\")
endfunction()\n\n")

  string (APPEND output
          "function(threemfv_print_debug_${TYPE_NAME}_notice PRINTABLE)
  threemfv_print_debug_in_grey(\"[${DISPLAY_LABEL}]${PAD}→ \${PRINTABLE}\")
endfunction()\n\n")

  string (
    APPEND
    output
    "function(threemfv_print_verbose_${TYPE_NAME}_notice PRINTABLE)
  threemfv_print_verbose_in_${COLOUR_NAME}(\"[${DISPLAY_LABEL}]${PAD}→ \${PRINTABLE}\")
endfunction()\n\n")

  string (APPEND output "function(threemfv_print_${TYPE_NAME}_notice PRINTABLE)
  threemfv_print_in_${COLOUR_NAME}(\"[${DISPLAY_LABEL}]${PAD}→ \${PRINTABLE}\")
endfunction()\n\n")

  file (APPEND "${GENERATED_PRINT_FUNCTIONS_FILE}" "${output}")
endmacro ()

foreach (COLOR_VAR IN LISTS ALL_BASE_COLOURS)
  generate_threemfv_print_functions ("${COLOR_VAR}")
endforeach ()

foreach (COLOR_VAR IN LISTS ALL_BRIGHT_COLOURS)
  generate_threemfv_print_functions ("${COLOR_VAR}")
endforeach ()

generate_threemfv_notice_functions (build "BUILD" GREEN)
generate_threemfv_notice_functions (cpm "CPM" YELLOW)
generate_threemfv_notice_functions (tests "TESTS" CYAN)
generate_threemfv_notice_functions (sanitizers "MODE" MAGENTA)
generate_threemfv_notice_functions (target "TARGET" BLUE)

include ("${GENERATED_PRINT_FUNCTIONS_FILE}")
