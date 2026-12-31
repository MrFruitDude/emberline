import ImageIO
import SwiftUI

/// The page's own pictures, which come along in the folder `things`.
@MainActor
enum Pictures {
    private static let kept: NSCache<NSString, CGImage> = {
        let cache = NSCache<NSString, CGImage>()
        cache.totalCostLimit = 48 << 20
        return cache
    }()

    /// Decoded for `size` pixels, since a small picture needs no large one behind it.
    static func image(_ name: String, size: Int) -> CGImage? {
        let key = "\(name) \(size)" as NSString
        if let image = kept.object(forKey: key) { return image }
        guard let url = Bundle.main.url(forResource: name, withExtension: "avif", subdirectory: "things"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                  kCGImageSourceCreateThumbnailFromImageAlways: true,
                  kCGImageSourceShouldCacheImmediately: true,
                  kCGImageSourceThumbnailMaxPixelSize: size,
              ] as CFDictionary)
        else { return nil }
        kept.setObject(image, forKey: key, cost: image.bytesPerRow * image.height)
        return image
    }

    static func theme(_ scheme: ColorScheme) -> String { scheme == .dark ? "night" : "day" }
}
