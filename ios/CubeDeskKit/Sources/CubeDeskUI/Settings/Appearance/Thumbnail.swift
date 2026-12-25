import ImageIO
import SwiftUI

extension View {
	func loadsThumbnail(of url: URL?, into image: Binding<Image?>) -> some View {
		task(id: url) {
			guard let url else { return image.wrappedValue = nil }
			let loaded = await Thumbnail.load(url)
			if !Task.isCancelled { image.wrappedValue = loaded.map { Image(decorative: $0, scale: 1) } }
		}
	}
}

private enum Thumbnail {
	private static let maximumPixels = 480

	nonisolated static func load(_ url: URL) async -> CGImage? {
		let options: [CFString: Any] = [
			kCGImageSourceCreateThumbnailFromImageAlways: true,
			kCGImageSourceCreateThumbnailWithTransform: true,
			kCGImageSourceShouldCacheImmediately: true,
			kCGImageSourceThumbnailMaxPixelSize: maximumPixels,
		]
		guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
		return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
	}
}
