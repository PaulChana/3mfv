#import "TMFVThumbnailProvider.h"

#include "thumbnail.h"

#import <AppKit/AppKit.h>
#import <ImageIO/ImageIO.h>
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <exception>
#include <vector>

namespace {

static constexpr auto smallest_render = 64.0;
static constexpr auto largest_render  = 1024.0;
static constexpr auto crop_margin     = 0.04;
static constexpr auto alpha_threshold = 8;
static constexpr auto colour_distance = 24;

CGImageRef decode_png (const std::vector<std::uint8_t> &png) {
    auto data = CFDataCreate (kCFAllocatorDefault, png.data (), static_cast<CFIndex> (png.size ()));
    auto source = CGImageSourceCreateWithData (data, nullptr);
    CFRelease (data);
    if (! source) {
        return nullptr;
    }
    auto image = CGImageSourceCreateImageAtIndex (source, 0, nullptr);
    CFRelease (source);
    return image;
}

bool differs (const std::uint8_t *pixel, const std::uint8_t *background) {
    if (pixel[3] <= alpha_threshold) {
        return false;
    }
    if (background[3] <= alpha_threshold) {
        return true;
    }
    auto distance = 0;
    for (auto channel = 0; channel < 3; ++channel) {
        distance +=
            std::abs (static_cast<int> (pixel[channel]) - static_cast<int> (background[channel]));
    }
    return distance > colour_distance;
}

CGImageRef crop_to_content (CGImageRef image) {
    auto width  = CGImageGetWidth (image);
    auto height = CGImageGetHeight (image);
    auto pixels = std::vector<std::uint8_t> (width * height * 4);
    auto space  = CGColorSpaceCreateDeviceRGB ();
    auto context =
        CGBitmapContextCreate (pixels.data (),
                               width,
                               height,
                               8,
                               width * 4,
                               space,
                               static_cast<CGBitmapInfo> (kCGImageAlphaPremultipliedLast));
    CGColorSpaceRelease (space);
    if (! context) {
        return CGImageRetain (image);
    }
    CGContextDrawImage (
        context,
        CGRectMake (0, 0, static_cast<CGFloat> (width), static_cast<CGFloat> (height)),
        image);
    CGContextRelease (context);

    const auto *background = pixels.data ();
    auto left              = width;
    auto right             = std::size_t {0};
    auto top               = height;
    auto bottom            = std::size_t {0};
    for (auto y = std::size_t {0}; y < height; ++y) {
        for (auto x = std::size_t {0}; x < width; ++x) {
            if (differs (&pixels[(y * width + x) * 4], background)) {
                left   = std::min (left, x);
                right  = std::max (right, x);
                top    = std::min (top, y);
                bottom = std::max (bottom, y);
            }
        }
    }
    if (left > right || top > bottom) {
        return CGImageRetain (image);
    }
    auto content_width  = static_cast<double> (right - left + 1);
    auto content_height = static_cast<double> (bottom - top + 1);
    auto margin         = std::max (content_width, content_height) * crop_margin;
    auto crop           = CGRectIntersection (
        CGRectMake (static_cast<double> (left) - margin,
                    static_cast<double> (top) - margin,
                    content_width + margin * 2,
                    content_height + margin * 2),
        CGRectMake (0, 0, static_cast<double> (width), static_cast<double> (height)));
    auto cropped = CGImageCreateWithImageInRect (image, CGRectIntegral (crop));
    return cropped ? cropped : CGImageRetain (image);
}

}

@implementation TMFVThumbnailProvider

- (void)provideThumbnailForFileRequest:(QLFileThumbnailRequest *)request
                     completionHandler:
                         (void (^) (QLThumbnailReply *_Nullable, NSError *_Nullable))handler {
    auto maximum = request.maximumSize;
    auto pixels  = std::clamp (
        std::max (maximum.width, maximum.height) * request.scale, smallest_render, largest_render);
    auto png = std::vector<std::uint8_t> {};
    try {
        png = threemfv::thumbnails::file_thumbnail (request.fileURL.fileSystemRepresentation,
                                                    static_cast<std::uint32_t> (pixels));
    } catch (const std::exception &exception) {
        handler (nil,
                 [NSError errorWithDomain:@"com.escapementaudio.3mfv"
                                     code:1
                                 userInfo:@{NSLocalizedDescriptionKey: @(exception.what ())}]);
        return;
    }
    auto full = decode_png (png);
    if (! full) {
        handler (nil, [NSError errorWithDomain:@"com.escapementaudio.3mfv" code:2 userInfo:nil]);
        return;
    }
    auto decoded = crop_to_content (full);
    CGImageRelease (full);
    id image    = CFBridgingRelease (decoded);
    auto width  = static_cast<double> (CGImageGetWidth (decoded));
    auto height = static_cast<double> (CGImageGetHeight (decoded));
    auto fit    = std::min (maximum.width / width, maximum.height / height);
    auto size   = CGSizeMake (std::max (1.0, std::round (width * fit)),
                              std::max (1.0, std::round (height * fit)));
    auto reply  = [QLThumbnailReply
        replyWithContextSize:size
                drawingBlock:^BOOL (CGContextRef context) {
                  CGContextSetInterpolationQuality (context, kCGInterpolationHigh);
                  auto pixels_wide = CGBitmapContextGetWidth (context);
                  auto pixels_high = CGBitmapContextGetHeight (context);
                  auto target      = pixels_wide > 0 && pixels_high > 0
                                         ? CGRectMake (0,
                                                       0,
                                                       static_cast<CGFloat> (pixels_wide),
                                                       static_cast<CGFloat> (pixels_high))
                                         : CGRectMake (0, 0, size.width, size.height);
                  CGContextDrawImage (context, target, (__bridge CGImageRef) image);
                  return YES;
                }];
    handler (reply, nil);
}

@end
