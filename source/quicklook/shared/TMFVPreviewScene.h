#pragma once

#import <SceneKit/SceneKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface TMFVPlateInfo : NSObject
@property (nonatomic, readonly) NSInteger number;
@property (nonatomic, readonly, copy) NSString *name;
@end

@interface TMFVPreviewScene : NSObject
@property (nonatomic, readonly) SCNScene *scene;
@property (nonatomic, readonly, copy) NSArray<TMFVPlateInfo *> *plates;

+ (nullable instancetype)sceneWithURL:(NSURL *)url error:(NSError **)error;

- (NSColor *)backgroundForDarkAppearance:(BOOL)dark;
- (void)applyDarkAppearance:(BOOL)dark;
- (void)showPlate:(NSInteger)number;
- (BOOL)visibleBoundsMin:(SCNVector3 *)min max:(SCNVector3 *)max;
@end

NS_ASSUME_NONNULL_END
