#pragma once

#include "model.h"
#include "zip_archive.h"

#include <optional>
#include <string>

namespace threemfv::model {

std::string root_model_path (const archive::zip_archive &archive);

std::optional<std::string> package_thumbnail_path (const archive::zip_archive &archive);

model read_model (const archive::zip_archive &archive);

}
