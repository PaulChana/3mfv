function (threemfv_register_unit_tests)
  add_test (NAME 3mfv-tests COMMAND 3mfv-tests)
endfunction ()

function (threemfv_add_tests)
  threemfv_add_target_unit_tests ()
  threemfv_register_unit_tests ()
endfunction ()
