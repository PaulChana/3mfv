#import "TMFVPreviewViewController.h"

#import "TMFVPreviewScene.h"

#import <SceneKit/SceneKit.h>
#include <algorithm>
#include <cmath>

namespace {

static constexpr auto field_of_view = 35.0;

NSString *localised (NSString *key) {
    return [[NSBundle bundleForClass:[TMFVPreviewViewController class]] localizedStringForKey:key
                                                                                        value:nil
                                                                                        table:nil];
}

static constexpr auto frame_margin     = 1.1;
static constexpr auto wheel_line_width = 16.0;
static constexpr auto controls_padding = 8.0;
static constexpr auto controls_spacing = 8.0;
static constexpr auto controls_inset   = 6.0;

double dot (SCNVector3 a, SCNVector3 b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

SCNVector3 cross (SCNVector3 a, SCNVector3 b) {
    return SCNVector3Make (a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
}

SCNVector3 normalised (SCNVector3 vector) {
    auto length = std::sqrt (vector.x * vector.x + vector.y * vector.y + vector.z * vector.z);
    return SCNVector3Make (vector.x / length, vector.y / length, vector.z / length);
}

}

@interface TMFVAppearanceView : NSView
@property (nonatomic, copy) void (^onAppearanceChange) (void);
@end

@implementation TMFVAppearanceView

- (void)viewDidChangeEffectiveAppearance {
    [super viewDidChangeEffectiveAppearance];
    if (self.onAppearanceChange) {
        self.onAppearanceChange ();
    }
}

@end

@interface TMFVHorizontalScrollView : NSScrollView
@end

@implementation TMFVHorizontalScrollView

- (void)scrollWheel:(NSEvent *)event {
    if (std::abs (event.scrollingDeltaY) <= std::abs (event.scrollingDeltaX)) {
        [super scrollWheel:event];
        return;
    }
    auto step   = event.hasPreciseScrollingDeltas ? 1.0 : wheel_line_width;
    auto clip   = self.contentView;
    auto limit  = std::max (0.0, NSWidth (self.documentView.frame) - NSWidth (clip.bounds));
    auto origin = clip.bounds.origin;
    origin.x    = std::clamp (origin.x - event.scrollingDeltaY * step, 0.0, limit);
    [clip scrollToPoint:origin];
    [self reflectScrolledClipView:clip];
}

@end

@implementation TMFVPreviewViewController {
    SCNView *_sceneView;
    SCNNode *_cameraNode;
    NSVisualEffectView *_controls;
    NSSegmentedControl *_plateControl;
    TMFVPreviewScene *_preview;
}

- (NSString *)nibName {
    return nil;
}

- (void)loadView {
    auto root            = [[TMFVAppearanceView alloc] initWithFrame:NSMakeRect (0, 0, 960, 680)];
    __weak auto weakSelf = self;
    root.onAppearanceChange = ^{
      [weakSelf applyAppearance];
    };
    _sceneView                     = [[SCNView alloc] initWithFrame:root.bounds options:nil];
    _sceneView.autoresizingMask    = NSViewWidthSizable | NSViewHeightSizable;
    _sceneView.allowsCameraControl = YES;
    _sceneView.antialiasingMode    = SCNAntialiasingModeMultisampling4X;
    _sceneView.backgroundColor     = NSColor.windowBackgroundColor;
    [root addSubview:_sceneView];
    self.view                 = root;
    self.preferredContentSize = NSMakeSize (960, 680);
}

- (BOOL)isDarkAppearance {
    auto match = [self.view.effectiveAppearance
        bestMatchFromAppearancesWithNames:@[NSAppearanceNameAqua, NSAppearanceNameDarkAqua]];
    return [match isEqualToString:NSAppearanceNameDarkAqua];
}

- (void)preparePreviewOfFileAtURL:(NSURL *)url
                completionHandler:(void (^) (NSError *_Nullable))handler {
    dispatch_async (dispatch_get_global_queue (QOS_CLASS_USER_INITIATED, 0), ^{
      NSError *error = nil;
      auto preview   = [TMFVPreviewScene sceneWithURL:url error:&error];
      dispatch_async (dispatch_get_main_queue (), ^{
        if (preview) {
            [self showPreview:preview];
        }
        handler (preview ? nil : error);
      });
    });
}

- (void)showPreview:(TMFVPreviewScene *)preview {
    _preview = preview;
    [self applyAppearance];

    auto camera                       = [SCNCamera camera];
    camera.fieldOfView                = field_of_view;
    camera.automaticallyAdjustsZRange = YES;
    _cameraNode                       = [SCNNode node];
    _cameraNode.camera                = camera;
    auto key                          = [SCNLight light];
    key.type                          = SCNLightTypeDirectional;
    key.intensity                     = 480;
    auto keyNode                      = [SCNNode node];
    keyNode.light                     = key;
    keyNode.eulerAngles               = SCNVector3Make (-0.25, 0.3, 0);
    [_cameraNode addChildNode:keyNode];
    [preview.scene.rootNode addChildNode:_cameraNode];

    _sceneView.scene           = preview.scene;
    _sceneView.pointOfView     = _cameraNode;
    auto controller            = _sceneView.defaultCameraController;
    controller.interactionMode = SCNInteractionModeOrbitTurntable;
    controller.worldUp         = SCNVector3Make (0, 1, 0);
    controller.inertiaEnabled  = YES;

    [self buildControls];
    [self.view layoutSubtreeIfNeeded];
    [self frameAnimated:NO];
}

- (void)buildControls {
    auto labels = [NSMutableArray<NSString *> arrayWithObject:localised (@"All plates")];
    for (TMFVPlateInfo *plate in _preview.plates) {
        auto name = plate.name.length > 0
                        ? plate.name
                        : [NSString stringWithFormat:localised (@"Plate %ld"),
                                                     static_cast<long> (plate.number)];
        [labels addObject:name];
    }

    _controls                                           = [[NSVisualEffectView alloc] init];
    _controls.material                                  = NSVisualEffectMaterialHUDWindow;
    _controls.blendingMode                              = NSVisualEffectBlendingModeWithinWindow;
    _controls.state                                     = NSVisualEffectStateActive;
    _controls.wantsLayer                                = YES;
    _controls.layer.cornerRadius                        = 10;
    _controls.translatesAutoresizingMaskIntoConstraints = NO;
    [self.view addSubview:_controls];

    auto reset =
        [NSButton buttonWithImage:[NSImage imageWithSystemSymbolName:@"scope"
                                            accessibilityDescription:localised (@"Reset view")]
                           target:self
                           action:@selector (resetView:)];
    reset.bezelStyle = NSBezelStyleRounded;
    reset.toolTip    = localised (@"Point the camera back at the plates");
    reset.translatesAutoresizingMaskIntoConstraints = NO;
    [reset setContentCompressionResistancePriority:NSLayoutPriorityRequired
                                    forOrientation:NSLayoutConstraintOrientationHorizontal];
    [_controls addSubview:reset];

    auto height     = reset.fittingSize.height;
    auto leading    = _controls.leadingAnchor;
    auto leading_in = controls_padding;
    if (_preview.plates.count > 1) {
        _plateControl =
            [NSSegmentedControl segmentedControlWithLabels:labels
                                              trackingMode:NSSegmentSwitchTrackingSelectOne
                                                    target:self
                                                    action:@selector (choosePlate:)];
        _plateControl.selectedSegment = 0;
        _plateControl.toolTip         = localised (@"Choose which plate to show");
        [_plateControl setToolTip:localised (@"Show every plate") forSegment:0];
        for (NSInteger segment = 1; segment < _plateControl.segmentCount; ++segment) {
            [_plateControl setToolTip:labels[static_cast<NSUInteger> (segment)] forSegment:segment];
        }
        auto scroll = [self scrollViewForPlateControl];
        [_controls addSubview:scroll];
        height = std::max (height, _plateControl.frame.size.height);
        [NSLayoutConstraint activateConstraints:@[
            [scroll.leadingAnchor constraintEqualToAnchor:_controls.leadingAnchor
                                                 constant:controls_padding],
            [scroll.centerYAnchor constraintEqualToAnchor:_controls.centerYAnchor],
        ]];
        leading    = scroll.trailingAnchor;
        leading_in = controls_spacing;
    }

    [NSLayoutConstraint activateConstraints:@[
        [reset.leadingAnchor constraintEqualToAnchor:leading constant:leading_in],
        [reset.trailingAnchor constraintEqualToAnchor:_controls.trailingAnchor
                                             constant:-controls_padding],
        [reset.centerYAnchor constraintEqualToAnchor:_controls.centerYAnchor],
        [_controls.heightAnchor constraintEqualToConstant:height + controls_inset * 2],
        [_controls.centerXAnchor constraintEqualToAnchor:self.view.centerXAnchor],
        [_controls.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor constant:-14],
        [_controls.leadingAnchor constraintGreaterThanOrEqualToAnchor:self.view.leadingAnchor
                                                             constant:14],
        [_controls.trailingAnchor constraintLessThanOrEqualToAnchor:self.view.trailingAnchor
                                                           constant:-14],
    ]];
}

- (NSScrollView *)scrollViewForPlateControl {
    [_plateControl sizeToFit];
    auto size                                        = _plateControl.frame.size;
    auto scroll                                      = [[TMFVHorizontalScrollView alloc] init];
    scroll.drawsBackground                           = NO;
    scroll.hasHorizontalScroller                     = YES;
    scroll.hasVerticalScroller                       = NO;
    scroll.autohidesScrollers                        = YES;
    scroll.scrollerStyle                             = NSScrollerStyleOverlay;
    scroll.verticalScrollElasticity                  = NSScrollElasticityNone;
    scroll.documentView                              = _plateControl;
    scroll.translatesAutoresizingMaskIntoConstraints = NO;
    [scroll setContentCompressionResistancePriority:NSLayoutPriorityDefaultLow
                                     forOrientation:NSLayoutConstraintOrientationHorizontal];
    auto natural_width     = [scroll.widthAnchor constraintEqualToConstant:size.width];
    natural_width.priority = NSLayoutPriorityDragThatCannotResizeWindow;
    [NSLayoutConstraint activateConstraints:@[
        natural_width,
        [scroll.widthAnchor constraintLessThanOrEqualToConstant:size.width],
        [scroll.heightAnchor constraintEqualToConstant:size.height],
    ]];
    return scroll;
}

- (void)choosePlate:(NSSegmentedControl *)sender {
    auto segment = sender.selectedSegment;
    auto number  = segment <= 0 ? 0 : _preview.plates[static_cast<NSUInteger> (segment - 1)].number;
    [_preview showPlate:number];
    [self frameAnimated:YES];
}

- (void)resetView:(id)sender {
    [self frameAnimated:YES];
}

- (void)applyAppearance {
    auto dark                  = [self isDarkAppearance];
    _sceneView.backgroundColor = [_preview backgroundForDarkAppearance:dark];
    [_preview applyDarkAppearance:dark];
}

- (void)frameAnimated:(BOOL)animated {
    auto min = SCNVector3Zero;
    auto max = SCNVector3Zero;
    if (! _cameraNode || ! [_preview visibleBoundsMin:&min max:&max]) {
        return;
    }
    auto centre    = SCNVector3Make ((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
    auto direction = normalised (SCNVector3Make (0.55, 0.85, 1.0));
    auto right     = normalised (cross (SCNVector3Make (0, 1, 0), direction));
    auto up        = cross (direction, right);
    auto size      = _sceneView.bounds.size;
    auto aspect    = size.width > 0 && size.height > 0 ? size.width / size.height : 1.0;
    auto vertical  = std::tan (field_of_view * M_PI / 360.0);
    auto horizontal = vertical * aspect;
    auto distance   = 1.0;
    for (auto corner = 0; corner < 8; ++corner) {
        auto point  = SCNVector3Make ((corner & 1) ? max.x : min.x,
                                      (corner & 2) ? max.y : min.y,
                                      (corner & 4) ? max.z : min.z);
        auto offset = SCNVector3Make (point.x - centre.x, point.y - centre.y, point.z - centre.z);
        auto depth  = dot (offset, direction);
        distance    = std::max ({distance,
                                 depth + std::abs (dot (offset, right)) / horizontal,
                                 depth + std::abs (dot (offset, up)) / vertical});
    }
    distance *= frame_margin;

    [SCNTransaction begin];
    SCNTransaction.animationDuration = animated ? 0.35 : 0.0;
    _cameraNode.position             = SCNVector3Make (centre.x + direction.x * distance,
                                                       centre.y + direction.y * distance,
                                                       centre.z + direction.z * distance);
    [_cameraNode lookAt:centre up:SCNVector3Make (0, 1, 0) localFront:SCNVector3Make (0, 0, -1)];
    [SCNTransaction commit];
    _sceneView.pointOfView                    = _cameraNode;
    _sceneView.defaultCameraController.target = centre;
}

@end
