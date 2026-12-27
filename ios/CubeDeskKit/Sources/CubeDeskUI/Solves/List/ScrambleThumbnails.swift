import CubeDeskPuzzles
import SwiftUI
import UIKit

@MainActor
final class ScrambleThumbnails {
	struct Key: Hashable, Sendable {
		let scramble: String
		let scrambleType: String
		let size: CGFloat
		let scale: CGFloat
	}

	private final class Entry {
		let image: UIImage?

		init(_ image: UIImage?) {
			self.image = image
		}
	}

	private nonisolated static let roundness: CGFloat = 0.16

	private let entries = NSCache<NSString, Entry>()
	private var renders: [Key: Task<UIImage?, Never>] = [:]
	private var prefetches: [Key: Task<Void, Never>] = [:]

	init() {
		entries.countLimit = 1000
	}

	func cached(_ key: Key) -> UIImage?? {
		entries.object(forKey: Self.name(key)).map(\.image)
	}

	func image(_ key: Key) async -> UIImage? {
		if let image = cached(key) { return image }
		if let render = renders[key] { return await render.value }
		let render = Task { await Self.render(key) }
		renders[key] = render
		let image = await render.value
		renders[key] = nil
		entries.setObject(Entry(image), forKey: Self.name(key))
		return image
	}

	func prefetch(_ key: Key) {
		if prefetches[key] != nil || cached(key) != nil { return }
		prefetches[key] = Task {
			_ = await image(key)
			prefetches[key] = nil
		}
	}

	func cancelPrefetch(_ key: Key) {
		prefetches.removeValue(forKey: key)?.cancel()
	}

	private static func name(_ key: Key) -> NSString {
		"\(key.scrambleType) \(key.size) \(key.scramble)" as NSString
	}

	@concurrent
	private nonisolated static func render(_ key: Key) async -> UIImage? {
		guard
			let drawing = ScrambleDrawing.make(
				scrambleTypeID: key.scrambleType, scramble: key.scramble, frontOnly: true
			),
			let context = CGContext(
				data: nil, width: Int(key.size * key.scale), height: Int(key.size * key.scale), bitsPerComponent: 8,
				bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB(),
				bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
			)
		else { return nil }

		let side = key.size * key.scale
		let fit = side / max(drawing.size.width, drawing.size.height)
		context.translateBy(x: (side - drawing.size.width * fit) / 2, y: side - (side - drawing.size.height * fit) / 2)
		context.scaleBy(x: fit, y: -fit)
		context.setLineJoin(.round)
		context.setLineWidth(drawing.cornerRadius * 2)
		for polygon in drawing.polygons {
			let color = polygon.color.hex(for: key.scrambleType)
			context.setFillColor(
				red: CGFloat(color >> 16 & 0xFF) / 255, green: CGFloat(color >> 8 & 0xFF) / 255,
				blue: CGFloat(color & 0xFF) / 255, alpha: 1
			)
			context.setStrokeColor(
				red: CGFloat(color >> 16 & 0xFF) / 255, green: CGFloat(color >> 8 & 0xFF) / 255,
				blue: CGFloat(color & 0xFF) / 255, alpha: 1
			)
			context.addPath(rounded(polygon.points))
			context.drawPath(using: .fillStroke)
		}
		context.setStrokeColor(gray: 0.9, alpha: 0.5)
		context.setLineWidth(drawing.cornerRadius * 1.5)
		for line in drawing.lines { context.strokeLineSegments(between: [line.start, line.end]) }
		return context.makeImage().map { UIImage(cgImage: $0, scale: key.scale, orientation: .up) }
	}

	private nonisolated static func rounded(_ points: [CGPoint]) -> CGPath {
		let path = CGMutablePath()
		guard let first = points.first, let last = points.last, points.count > 2 else { return path }
		let ends = points.dropFirst() + [first]
		let shortest = zip(points, ends).map { hypot($0.x - $1.x, $0.y - $1.y) }.min() ?? 0
		path.move(to: CGPoint(x: (first.x + last.x) / 2, y: (first.y + last.y) / 2))
		for (corner, next) in zip(points, ends) {
			path.addArc(tangent1End: corner, tangent2End: next, radius: shortest * roundness)
		}
		path.closeSubpath()
		return path
	}
}
