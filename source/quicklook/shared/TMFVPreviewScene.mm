#import "TMFVPreviewScene.h"

#include "scene.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <map>
#include <nlohmann/json.hpp>
#include <numeric>
#include <optional>
#include <string>
#include <utility>
#include <vector>

namespace {

static constexpr auto minor_step                = 10.0;
static constexpr auto major_step                = 50.0;
static constexpr auto loose_margin              = 10.0;
static constexpr auto underside_opacity         = 0.3;
static constexpr auto underside_rendering_order = NSInteger {10};

struct area {
    double min_x {};
    double min_y {};
    double width {};
    double depth {};
};

struct box {
    std::array<double, 3> min {};
    std::array<double, 3> max {};
    bool empty = true;

    void include (const std::array<double, 3> &point) {
        for (auto axis = std::size_t {0}; axis < 3; ++axis) {
            min[axis] = empty ? point[axis] : std::min (min[axis], point[axis]);
            max[axis] = empty ? point[axis] : std::max (max[axis], point[axis]);
        }
        empty = false;
    }

    void include (const box &other) {
        if (! other.empty) {
            include (other.min);
            include (other.max);
        }
    }
};

struct triangle_mesh {
    std::vector<float> positions;
    std::vector<float> normals;
};

std::optional<box> json_bounds (const nlohmann::json &value) {
    if (! value.is_object ()) {
        return std::nullopt;
    }
    auto result = box {};
    result.include (value.at ("min").get<std::array<double, 3>> ());
    result.include (value.at ("max").get<std::array<double, 3>> ());
    return result;
}

std::optional<area> plate_area (const nlohmann::json &plate, const nlohmann::json &bed) {
    auto origin = plate.at ("origin").get<std::array<double, 2>> ();
    if (bed.is_object ()) {
        return area {origin[0] + bed.at ("minX").get<double> (),
                     origin[1] + bed.at ("minY").get<double> (),
                     bed.at ("width").get<double> (),
                     bed.at ("depth").get<double> ()};
    }
    auto bounds = json_bounds (plate.at ("bounds"));
    if (! bounds) {
        return std::nullopt;
    }
    auto min_x = std::floor ((bounds->min[0] - loose_margin) / minor_step) * minor_step;
    auto min_y = std::floor ((bounds->min[1] - loose_margin) / minor_step) * minor_step;
    auto max_x = std::ceil ((bounds->max[0] + loose_margin) / minor_step) * minor_step;
    auto max_y = std::ceil ((bounds->max[1] + loose_margin) / minor_step) * minor_step;
    return area {min_x, min_y, max_x - min_x, max_y - min_y};
}

void append_triangle (triangle_mesh &mesh, const float *a, const float *b, const float *c) {
    auto ux     = b[0] - a[0];
    auto uy     = b[1] - a[1];
    auto uz     = b[2] - a[2];
    auto vx     = c[0] - a[0];
    auto vy     = c[1] - a[1];
    auto vz     = c[2] - a[2];
    auto nx     = uy * vz - uz * vy;
    auto ny     = uz * vx - ux * vz;
    auto nz     = ux * vy - uy * vx;
    auto length = std::sqrt (nx * nx + ny * ny + nz * nz);
    if (length > 0.0f) {
        nx /= length;
        ny /= length;
        nz /= length;
    } else {
        nz = 1.0f;
    }
    for (const auto *corner : {a, b, c}) {
        mesh.positions.insert (mesh.positions.end (), corner, corner + 3);
        mesh.normals.insert (mesh.normals.end (), {nx, ny, nz});
    }
}

NSData *float_data (const std::vector<float> &values) {
    return [NSData dataWithBytes:values.data () length:values.size () * sizeof (float)];
}

SCNGeometrySource *vector_source (const std::vector<float> &values,
                                  SCNGeometrySourceSemantic semantic) {
    return [SCNGeometrySource geometrySourceWithData:float_data (values)
                                            semantic:semantic
                                         vectorCount:static_cast<NSInteger> (values.size () / 3)
                                     floatComponents:YES
                                 componentsPerVector:3
                                   bytesPerComponent:sizeof (float)
                                          dataOffset:0
                                          dataStride:sizeof (float) * 3];
}

SCNGeometryElement *sequential_element (std::size_t vertex_count, SCNGeometryPrimitiveType type) {
    auto indices = std::vector<std::uint32_t> (vertex_count);
    std::iota (indices.begin (), indices.end (), std::uint32_t {0});
    auto per_primitive = type == SCNGeometryPrimitiveTypeLine ? std::size_t {2} : std::size_t {3};
    auto data          = [NSData dataWithBytes:indices.data ()
                                        length:indices.size () * sizeof (std::uint32_t)];
    return [SCNGeometryElement
        geometryElementWithData:data
                  primitiveType:type
                 primitiveCount:static_cast<NSInteger> (vertex_count / per_primitive)
                  bytesPerIndex:sizeof (std::uint32_t)];
}

NSColor *hex_colour (const std::string &hex) {
    auto value = 0u;
    if (hex.size () == 7) {
        value = static_cast<unsigned> (std::stoul (hex.substr (1), nullptr, 16));
    }
    return [NSColor colorWithSRGBRed:((value >> 16) & 0xff) / 255.0
                               green:((value >> 8) & 0xff) / 255.0
                                blue:(value & 0xff) / 255.0
                               alpha:1.0];
}

SCNNode *model_node (const triangle_mesh &mesh, const std::string &colour) {
    auto geometry =
        [SCNGeometry geometryWithSources:@[
            vector_source (mesh.positions, SCNGeometrySourceSemanticVertex),
            vector_source (mesh.normals, SCNGeometrySourceSemanticNormal)
        ]
                                elements:@[sequential_element (mesh.positions.size () / 3,
                                                               SCNGeometryPrimitiveTypeTriangles)]];
    auto material              = [SCNMaterial material];
    material.lightingModelName = SCNLightingModelBlinn;
    material.diffuse.contents  = hex_colour (colour);
    material.specular.contents = [NSColor colorWithWhite:0.18 alpha:1.0];
    material.shininess         = 0.25;
    material.doubleSided       = YES;
    geometry.materials         = @[material];
    return [SCNNode nodeWithGeometry:geometry];
}

std::vector<float> grid_lines (const area &bed, double step) {
    auto lines = std::vector<float> {};
    auto max_x = bed.min_x + bed.width;
    auto max_y = bed.min_y + bed.depth;
    auto add   = [&lines] (double x1, double y1, double x2, double y2) {
        lines.insert (lines.end (),
                      {static_cast<float> (x1),
                       static_cast<float> (y1),
                       0.0f,
                       static_cast<float> (x2),
                       static_cast<float> (y2),
                       0.0f});
    };
    for (auto x = std::ceil (bed.min_x / step) * step; x <= max_x; x += step) {
        add (x, bed.min_y, x, max_y);
    }
    for (auto y = std::ceil (bed.min_y / step) * step; y <= max_y; y += step) {
        add (bed.min_x, y, max_x, y);
    }
    return lines;
}

std::vector<float> outline_lines (const area &bed) {
    auto x1 = static_cast<float> (bed.min_x);
    auto y1 = static_cast<float> (bed.min_y);
    auto x2 = static_cast<float> (bed.min_x + bed.width);
    auto y2 = static_cast<float> (bed.min_y + bed.depth);
    return {x1, y1, 0, x2, y1, 0, x2, y1, 0, x2, y2, 0, x2, y2, 0, x1, y2, 0, x1, y2, 0, x1, y1, 0};
}

SCNNode *line_node (const std::vector<float> &lines, SCNMaterial *material) {
    auto geometry =
        [SCNGeometry geometryWithSources:@[vector_source (lines, SCNGeometrySourceSemanticVertex)]
                                elements:@[sequential_element (lines.size () / 3,
                                                               SCNGeometryPrimitiveTypeLine)]];
    geometry.materials = @[material];
    return [SCNNode nodeWithGeometry:geometry];
}

SCNMaterial *flat_material () {
    auto material              = [SCNMaterial material];
    material.lightingModelName = SCNLightingModelConstant;
    material.doubleSided       = YES;
    return material;
}

struct bed_materials {
    SCNMaterial *surface;
    SCNMaterial *underside;
    SCNMaterial *grid;
    SCNMaterial *major;
    SCNMaterial *outline;
};

bed_materials make_bed_materials () {
    auto materials = bed_materials {
        flat_material (), flat_material (), flat_material (), flat_material (), flat_material ()};
    materials.surface.doubleSided           = NO;
    materials.underside.doubleSided         = NO;
    materials.underside.cullMode            = SCNCullModeFront;
    materials.underside.transparency        = underside_opacity;
    materials.underside.blendMode           = SCNBlendModeAlpha;
    materials.underside.writesToDepthBuffer = NO;
    return materials;
}

SCNNode *surface_node (const area &bed, SCNMaterial *material, NSInteger rendering_order) {
    auto plane      = [SCNPlane planeWithWidth:bed.width height:bed.depth];
    plane.materials = @[material];
    auto node       = [SCNNode nodeWithGeometry:plane];
    node.position   = SCNVector3Make (bed.min_x + bed.width / 2, bed.min_y + bed.depth / 2, -0.05);
    node.renderingOrder = rendering_order;
    return node;
}

SCNNode *bed_node (const area &bed, const bed_materials &materials) {
    auto grid    = materials.grid;
    auto major   = materials.major;
    auto outline = materials.outline;
    auto node    = [SCNNode node];
    [node addChildNode:surface_node (bed, materials.surface, 0)];
    [node addChildNode:surface_node (bed, materials.underside, underside_rendering_order)];
    [node addChildNode:line_node (grid_lines (bed, minor_step), grid)];
    [node addChildNode:line_node (grid_lines (bed, major_step), major)];
    [node addChildNode:line_node (outline_lines (bed), outline)];
    return node;
}

SCNVector3 to_scene (const std::array<double, 3> &point) {
    return SCNVector3Make (point[0], point[2], -point[1]);
}

}

@implementation TMFVPlateInfo

- (instancetype)initWithNumber:(NSInteger)number name:(NSString *)name {
    if ((self = [super init])) {
        _number = number;
        _name   = [name copy];
    }
    return self;
}

@end

@implementation TMFVPreviewScene {
    std::map<NSInteger, box> _plateBounds;
    std::map<NSInteger, SCNNode *> _plateNodes;
    NSInteger _shownPlate;
    bed_materials _bed;
}

+ (nullable instancetype)sceneWithURL:(NSURL *)url error:(NSError **)error {
    try {
        auto loaded = threemfv::scene::load_scene (url.fileSystemRepresentation);
        return [[self alloc] initWithLoadedScene:loaded];
    } catch (const std::exception &exception) {
        if (error) {
            *error = [NSError errorWithDomain:@"com.escapementaudio.3mfv"
                                         code:1
                                     userInfo:@{NSLocalizedDescriptionKey: @(exception.what ())}];
        }
        return nil;
    }
}

- (instancetype)initWithLoadedScene:(const threemfv::scene::scene &)loaded {
    if (! (self = [super init])) {
        return nil;
    }
    auto summary = nlohmann::json::parse (loaded.summary_json);
    _scene       = [SCNScene scene];
    _bed         = make_bed_materials ();
    [self applyDarkAppearance:YES];

    auto content        = [SCNNode node];
    content.eulerAngles = SCNVector3Make (-M_PI_2, 0, 0);
    [_scene.rootNode addChildNode:content];

    auto plateNode = [&] (NSInteger number) {
        auto found = _plateNodes.find (number);
        if (found != _plateNodes.end ()) {
            return found->second;
        }
        auto node = [SCNNode node];
        [content addChildNode:node];
        _plateNodes[number] = node;
        return node;
    };

    auto meshes = std::map<std::pair<NSInteger, std::string>, triangle_mesh> {};
    for (const auto &part : summary.at ("parts")) {
        auto plate         = part.at ("plate").get<NSInteger> ();
        auto vertex_offset = part.at ("vertexOffset").get<std::size_t> ();
        auto index_offset  = part.at ("indexOffset").get<std::size_t> ();
        auto index_count   = part.at ("indexCount").get<std::size_t> ();
        auto &mesh         = meshes[{plate, part.at ("colour").get<std::string> ()}];
        for (auto index = index_offset; index + 2 < index_offset + index_count; index += 3) {
            const auto *a = &loaded.positions[(vertex_offset + loaded.indices[index]) * 3];
            const auto *b = &loaded.positions[(vertex_offset + loaded.indices[index + 1]) * 3];
            const auto *c = &loaded.positions[(vertex_offset + loaded.indices[index + 2]) * 3];
            append_triangle (mesh, a, b, c);
        }
        if (auto bounds = json_bounds (part.at ("bounds"))) {
            _plateBounds[plate].include (*bounds);
        }
    }
    for (const auto &[key, mesh] : meshes) {
        if (! mesh.positions.empty ()) {
            [plateNode (key.first) addChildNode:model_node (mesh, key.second)];
        }
    }

    auto plates = [NSMutableArray<TMFVPlateInfo *> array];
    for (const auto &plate : summary.at ("plates")) {
        auto number = plate.at ("number").get<NSInteger> ();
        auto name   = plate.at ("name").get<std::string> ();
        [plates addObject:[[TMFVPlateInfo alloc] initWithNumber:number name:@(name.c_str ())]];
        if (auto bed = plate_area (plate, summary.at ("bed"))) {
            [plateNode (number) addChildNode:bed_node (*bed, _bed)];
            _plateBounds[number].include (std::array<double, 3> {bed->min_x, bed->min_y, 0.0});
            _plateBounds[number].include (
                std::array<double, 3> {bed->min_x + bed->width, bed->min_y + bed->depth, 0.0});
        }
    }
    _plates = [plates copy];
    [self addLights];
    [self showPlate:0];
    return self;
}

- (void)addLights {
    auto ambient      = [SCNLight light];
    ambient.type      = SCNLightTypeAmbient;
    ambient.intensity = 260;
    auto ambientNode  = [SCNNode node];
    ambientNode.light = ambient;
    [_scene.rootNode addChildNode:ambientNode];

    auto overhead            = [SCNLight light];
    overhead.type            = SCNLightTypeDirectional;
    overhead.intensity       = 320;
    auto overheadNode        = [SCNNode node];
    overheadNode.light       = overhead;
    overheadNode.eulerAngles = SCNVector3Make (-M_PI / 2.6, M_PI / 5, 0);
    [_scene.rootNode addChildNode:overheadNode];
}

- (NSColor *)backgroundForDarkAppearance:(BOOL)dark {
    return hex_colour (dark ? "#23201c" : "#faf4ed");
}

- (void)applyDarkAppearance:(BOOL)dark {
    [SCNTransaction begin];
    SCNTransaction.animationDuration = 0;
    _scene.background.contents       = [self backgroundForDarkAppearance:dark];
    _bed.surface.diffuse.contents    = hex_colour (dark ? "#34302a" : "#ebe4dc");
    _bed.underside.diffuse.contents  = _bed.surface.diffuse.contents;
    _bed.grid.diffuse.contents       = hex_colour (dark ? "#4a453d" : "#d6cec5");
    _bed.major.diffuse.contents      = hex_colour (dark ? "#6b645a" : "#b8b3ae");
    _bed.outline.diffuse.contents    = hex_colour (dark ? "#8a8378" : "#8f8a85");
    [SCNTransaction commit];
}

- (void)showPlate:(NSInteger)number {
    _shownPlate = number;
    for (const auto &[plate, node] : _plateNodes) {
        node.hidden = number != 0 && plate != number;
    }
}

- (BOOL)visibleBoundsMin:(SCNVector3 *)min max:(SCNVector3 *)max {
    auto visible = box {};
    for (const auto &[plate, bounds] : _plateBounds) {
        if (_shownPlate == 0 || plate == _shownPlate) {
            visible.include (bounds);
        }
    }
    if (visible.empty) {
        return NO;
    }
    auto low  = to_scene (visible.min);
    auto high = to_scene (visible.max);
    *min      = SCNVector3Make (
        std::min (low.x, high.x), std::min (low.y, high.y), std::min (low.z, high.z));
    *max = SCNVector3Make (
        std::max (low.x, high.x), std::max (low.y, high.y), std::max (low.z, high.z));
    return YES;
}

@end
