#include "model_reader.h"

#include "number_parsing.h"

#include <map>
#include <pugixml.hpp>
#include <stdexcept>
#include <utility>

namespace threemfv::model {

namespace {

static constexpr auto model_relationship_suffix     = std::string_view {"/3dmodel"};
static constexpr auto thumbnail_relationship_suffix = std::string_view {"/thumbnail"};
static constexpr auto default_root_model            = std::string_view {"3D/3dmodel.model"};
static constexpr auto maximum_component_depth       = 32;

struct mesh_data {
    std::vector<vec3> vertices;
    std::vector<std::array<std::uint32_t, 3>> triangles;
};

struct component_reference {
    std::string path;
    std::uint32_t object_id {};
    transform placement = transform::identity ();
};

struct object_resource {
    std::string name;
    std::optional<mesh_data> mesh;
    std::vector<component_reference> components;
    std::optional<rgba> colour;
};

struct model_file {
    std::map<std::uint32_t, object_resource> objects;
};

std::string_view local_name (std::string_view name) {
    auto colon = name.find (':');
    return colon == std::string_view::npos ? name : name.substr (colon + 1);
}

pugi::xml_node child_named (const pugi::xml_node &parent, std::string_view name) {
    for (auto child : parent.children ()) {
        if (child.type () == pugi::node_element && local_name (child.name ()) == name) {
            return child;
        }
    }
    return {};
}

template <typename visitor_type>
void for_each_child_named (const pugi::xml_node &parent,
                           std::string_view name,
                           visitor_type &&visitor) {
    for (auto child : parent.children ()) {
        if (child.type () == pugi::node_element && local_name (child.name ()) == name) {
            visitor (child);
        }
    }
}

pugi::xml_attribute attribute_named (const pugi::xml_node &node, std::string_view name) {
    for (auto attribute : node.attributes ()) {
        if (local_name (attribute.name ()) == name) {
            return attribute;
        }
    }
    return {};
}

std::optional<std::uint32_t> unsigned_attribute (const pugi::xml_node &node,
                                                 std::string_view name) {
    auto attribute = attribute_named (node, name);
    if (! attribute) {
        return std::nullopt;
    }
    auto value = parse_unsigned (attribute.value ());
    if (! value || *value > 0xffffffffULL) {
        return std::nullopt;
    }
    return static_cast<std::uint32_t> (*value);
}

pugi::xml_document parse_xml (const std::string &contents, std::string_view name) {
    auto document = pugi::xml_document {};
    auto result   = document.load_buffer (
        contents.data (), contents.size (), pugi::parse_default, pugi::encoding_utf8);
    if (! result) {
        throw std::runtime_error {std::string {name} +
                                  " is not valid XML: " + result.description ()};
    }
    return document;
}

double unit_scale (std::string_view unit) {
    if (unit == "micron") {
        return 0.001;
    }
    if (unit == "centimeter") {
        return 10.0;
    }
    if (unit == "inch") {
        return 25.4;
    }
    if (unit == "foot") {
        return 304.8;
    }
    if (unit == "meter") {
        return 1000.0;
    }
    return 1.0;
}

std::string resolve_target (std::string_view target, std::string_view relative_to) {
    if (! target.empty () && target.front () == '/') {
        return archive::zip_archive::normalise (target);
    }
    auto base  = std::string {relative_to};
    auto slash = base.rfind ('/');
    base       = slash == std::string::npos ? std::string {} : base.substr (0, slash + 1);
    return archive::zip_archive::normalise (base + std::string {target});
}

std::optional<std::string> relationship_target (const archive::zip_archive &archive,
                                                std::string_view suffix) {
    auto contents = archive.read ("_rels/.rels");
    if (! contents) {
        return std::nullopt;
    }
    auto document = pugi::xml_document {};
    if (! document.load_buffer (contents->data (), contents->size ())) {
        return std::nullopt;
    }
    for (auto relationship : child_named (document, "Relationships").children ()) {
        auto type = std::string_view {attribute_named (relationship, "Type").value ()};
        if (type.ends_with (suffix)) {
            return archive::zip_archive::normalise (
                attribute_named (relationship, "Target").value ());
        }
    }
    return std::nullopt;
}

class colour_table {
public:
    void read (const pugi::xml_node &resources) {
        for_each_child_named (resources, "basematerials", [this] (const pugi::xml_node &group) {
            add_group (group, "base", "displaycolor");
        });
        for_each_child_named (resources, "colorgroup", [this] (const pugi::xml_node &group) {
            add_group (group, "color", "color");
        });
    }

    [[nodiscard]] std::optional<rgba> find (std::uint32_t group_id, std::uint32_t index) const {
        auto group = m_groups.find (group_id);
        if (group == m_groups.end () || index >= group->second.size ()) {
            return std::nullopt;
        }
        return group->second[index];
    }

private:
    void add_group (const pugi::xml_node &group,
                    std::string_view entry_name,
                    std::string_view colour_attribute) {
        auto id = unsigned_attribute (group, "id");
        if (! id) {
            return;
        }
        auto &colours = m_groups[*id];
        for_each_child_named (group, entry_name, [&] (const pugi::xml_node &entry) {
            colours.push_back (parse_colour (attribute_named (entry, colour_attribute).value ())
                                   .value_or (rgba {128, 128, 128, 255}));
        });
    }

    std::map<std::uint32_t, std::vector<rgba>> m_groups;
};

mesh_data read_mesh (const pugi::xml_node &mesh_node, double scale) {
    auto mesh     = mesh_data {};
    auto vertices = child_named (mesh_node, "vertices");
    for_each_child_named (vertices, "vertex", [&] (const pugi::xml_node &vertex) {
        auto x = parse_double (attribute_named (vertex, "x").value ()).value_or (0.0);
        auto y = parse_double (attribute_named (vertex, "y").value ()).value_or (0.0);
        auto z = parse_double (attribute_named (vertex, "z").value ()).value_or (0.0);
        mesh.vertices.push_back ({static_cast<float> (x * scale),
                                  static_cast<float> (y * scale),
                                  static_cast<float> (z * scale)});
    });
    auto vertex_count = mesh.vertices.size ();
    auto triangles    = child_named (mesh_node, "triangles");
    for_each_child_named (triangles, "triangle", [&] (const pugi::xml_node &triangle) {
        auto v1 = unsigned_attribute (triangle, "v1");
        auto v2 = unsigned_attribute (triangle, "v2");
        auto v3 = unsigned_attribute (triangle, "v3");
        if (! v1 || ! v2 || ! v3 || *v1 >= vertex_count || *v2 >= vertex_count ||
            *v3 >= vertex_count) {
            return;
        }
        mesh.triangles.push_back ({*v1, *v2, *v3});
    });
    return mesh;
}

model_file read_model_file (const pugi::xml_node &model_node, std::string_view path) {
    auto scale     = unit_scale (attribute_named (model_node, "unit").value ());
    auto resources = child_named (model_node, "resources");
    auto colours   = colour_table {};
    colours.read (resources);
    auto file = model_file {};
    for_each_child_named (resources, "object", [&] (const pugi::xml_node &object_node) {
        auto id = unsigned_attribute (object_node, "id");
        if (! id) {
            return;
        }
        auto object = object_resource {};
        object.name = attribute_named (object_node, "name").value ();
        auto group  = unsigned_attribute (object_node, "pid");
        if (group) {
            object.colour =
                colours.find (*group, unsigned_attribute (object_node, "pindex").value_or (0));
        }
        if (auto mesh_node = child_named (object_node, "mesh")) {
            object.mesh = read_mesh (mesh_node, scale);
        }
        for_each_child_named (
            child_named (object_node, "components"),
            "component",
            [&] (const pugi::xml_node &component_node) {
                auto object_id = unsigned_attribute (component_node, "objectid");
                if (! object_id) {
                    return;
                }
                auto reference      = component_reference {};
                reference.object_id = *object_id;
                auto target = std::string_view {attribute_named (component_node, "path").value ()};
                reference.path =
                    target.empty () ? std::string {path} : resolve_target (target, path);
                reference.placement =
                    transform::parse (attribute_named (component_node, "transform").value ())
                        .value_or (transform::identity ());
                object.components.push_back (std::move (reference));
            });
        file.objects.emplace (*id, std::move (object));
    });
    return file;
}

class model_builder {
public:
    explicit model_builder (const archive::zip_archive &archive)
        : m_archive (archive) {
    }

    model build () {
        auto root_path = root_model_path (m_archive);
        auto contents  = m_archive.read (root_path);
        if (! contents) {
            throw std::runtime_error {"The package has no 3D model at " + root_path};
        }
        auto document   = parse_xml (*contents, root_path);
        auto model_node = child_named (document, "model");
        if (! model_node) {
            throw std::runtime_error {root_path + " has no model element"};
        }
        m_files.emplace (root_path, read_model_file (model_node, root_path));
        read_metadata (model_node);

        for_each_child_named (
            child_named (model_node, "build"), "item", [&] (const pugi::xml_node &item_node) {
                auto object_id = unsigned_attribute (item_node, "objectid");
                if (! object_id) {
                    return;
                }
                auto item_path = std::string_view {attribute_named (item_node, "path").value ()};
                auto path = item_path.empty () ? root_path : resolve_target (item_path, root_path);
                auto placement =
                    transform::parse (attribute_named (item_node, "transform").value ())
                        .value_or (transform::identity ());
                auto item      = build_item {};
                item.object_id = *object_id;
                item.printable =
                    std::string_view {attribute_named (item_node, "printable").value ()} != "0";
                if (const auto *object = find_object (path, *object_id)) {
                    item.name = object->name;
                }
                auto item_index = m_result.items.size ();
                m_result.items.push_back (item);
                emit (path, *object_id, placement, item_index, std::nullopt, 0);
            });
        return std::move (m_result);
    }

private:
    void read_metadata (const pugi::xml_node &model_node) {
        for_each_child_named (model_node, "metadata", [&] (const pugi::xml_node &metadata) {
            auto name = local_name (attribute_named (metadata, "name").value ());
            if (name == "Application") {
                m_result.application = metadata.text ().get ();
            } else if (name == "Title") {
                m_result.title = metadata.text ().get ();
            }
        });
    }

    const object_resource *find_object (const std::string &path, std::uint32_t object_id) {
        auto file = m_files.find (path);
        if (file == m_files.end ()) {
            file = m_files.emplace (path, load_file (path)).first;
        }
        auto object = file->second.objects.find (object_id);
        return object == file->second.objects.end () ? nullptr : &object->second;
    }

    model_file load_file (const std::string &path) {
        auto contents = m_archive.read (path);
        if (! contents) {
            return {};
        }
        auto document = parse_xml (*contents, path);
        return read_model_file (child_named (document, "model"), path);
    }

    void emit (const std::string &path,
               std::uint32_t object_id,
               const transform &placement,
               std::size_t item_index,
               std::optional<rgba> inherited_colour,
               int depth) {
        if (depth > maximum_component_depth) {
            return;
        }
        const auto *object = find_object (path, object_id);
        if (object == nullptr) {
            return;
        }
        auto colour = object->colour ? object->colour : inherited_colour;
        if (object->mesh && ! object->mesh->triangles.empty ()) {
            add_part (*object, object_id, placement, item_index, colour);
        }
        for (const auto &component : object->components) {
            emit (component.path,
                  component.object_id,
                  component.placement.then (placement),
                  item_index,
                  colour,
                  depth + 1);
        }
    }

    void add_part (const object_resource &object,
                   std::uint32_t mesh_object_id,
                   const transform &placement,
                   std::size_t item_index,
                   std::optional<rgba> colour) {
        auto &item          = m_result.items[item_index];
        auto part           = model_part {};
        part.name           = object.name.empty () ? item.name : object.name;
        part.object_id      = item.object_id;
        part.mesh_object_id = mesh_object_id;
        part.item_index     = item_index;
        part.colour         = colour;
        part.positions.reserve (object.mesh->vertices.size () * 3);
        for (const auto &vertex : object.mesh->vertices) {
            auto placed = placement.apply (vertex);
            part.positions.insert (part.positions.end (), {placed.x, placed.y, placed.z});
            part.bounds.include (placed);
        }
        auto mirrored = placement.determinant () < 0.0;
        part.indices.reserve (object.mesh->triangles.size () * 3);
        for (const auto &triangle : object.mesh->triangles) {
            if (mirrored) {
                part.indices.insert (part.indices.end (), {triangle[0], triangle[2], triangle[1]});
            } else {
                part.indices.insert (part.indices.end (), {triangle[0], triangle[1], triangle[2]});
            }
        }
        item.bounds.include (part.bounds);
        m_result.parts.push_back (std::move (part));
    }

    const archive::zip_archive &m_archive;
    std::map<std::string, model_file> m_files;
    model m_result;
};

}

std::string root_model_path (const archive::zip_archive &archive) {
    auto target = relationship_target (archive, model_relationship_suffix);
    if (target && archive.contains (*target)) {
        return *target;
    }
    return std::string {default_root_model};
}

std::optional<std::string> package_thumbnail_path (const archive::zip_archive &archive) {
    auto target = relationship_target (archive, thumbnail_relationship_suffix);
    if (target && archive.contains (*target)) {
        return target;
    }
    return std::nullopt;
}

model read_model (const archive::zip_archive &archive) {
    return model_builder {archive}.build ();
}

}
