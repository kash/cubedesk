import SwiftUI

struct MarkDrawing: View {
	let isDrawn: Bool
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		if reduceMotion {
			Logomark().fill(Palette.white).opacity(isDrawn ? 1 : 0)
		} else {
			DrawnMark(progress: isDrawn ? 1 : 0).fill(Palette.white)
		}
	}
}

private struct DrawnMark: Shape {
	var progress: CGFloat

	var animatableData: CGFloat {
		get { progress }
		set { progress = newValue }
	}

	func path(in rect: CGRect) -> Path {
		guard progress < 1 else { return Logomark().path(in: rect) }
		let scale = rect.width / 386
		return Self.bands.enumerated().reduce(into: Path()) { path, band in
			let local = (progress - CGFloat(band.offset) * 0.17) / 0.66
			let clamped = min(max(local, 0), 1)
			let eased = clamped * clamped * (3 - 2 * clamped)
			path.addPath(band.element.path(progress: eased).applying(
				CGAffineTransform(translationX: rect.minX, y: rect.minY).scaledBy(x: scale, y: scale)
			))
		}
	}

	private static let bands = [
		MarkBand(
			outer: [CGPoint(x: 100, y: 139.5), CGPoint(x: 7, y: 93), CGPoint(x: 193, y: 0), CGPoint(x: 379, y: 93), CGPoint(x: 193, y: 186), CGPoint(x: 100, y: 139.5)],
			inner: [CGPoint(x: 155.04, y: 111.98), CGPoint(x: 117.08, y: 93), CGPoint(x: 193, y: 55.04), CGPoint(x: 268.92, y: 93), CGPoint(x: 193, y: 130.96), CGPoint(x: 155.04, y: 111.98)]
		),
		MarkBand(
			outer: [CGPoint(x: 182, y: 205.1), CGPoint(x: 0, y: 114.1), CGPoint(x: 0, y: 332.1), CGPoint(x: 182, y: 423.1)],
			inner: [CGPoint(x: 182, y: 265.47), CGPoint(x: 54, y: 201.47), CGPoint(x: 54, y: 298.72), CGPoint(x: 182, y: 362.72)]
		),
		MarkBand(
			outer: [CGPoint(x: 204, y: 314.1), CGPoint(x: 204, y: 423.1), CGPoint(x: 386, y: 332.1), CGPoint(x: 386, y: 114.1), CGPoint(x: 204, y: 205.1), CGPoint(x: 204, y: 314.1)],
			inner: [CGPoint(x: 258, y: 287.1), CGPoint(x: 258, y: 335.72), CGPoint(x: 332, y: 298.72), CGPoint(x: 332, y: 201.47), CGPoint(x: 258, y: 238.47), CGPoint(x: 258, y: 287.1)]
		),
	]
}

private struct MarkBand {
	let outer: [CGPoint]
	let inner: [CGPoint]
	private let distances: [CGFloat]

	init(outer: [CGPoint], inner: [CGPoint]) {
		self.outer = outer
		self.inner = inner
		distances = zip(outer, outer.dropFirst()).reduce(into: [0]) { total, segment in
			total.append((total.last ?? 0) + hypot(segment.1.x - segment.0.x, segment.1.y - segment.0.y))
		}
	}

	func path(progress: CGFloat) -> Path {
		guard progress > 0, let length = distances.last else { return Path() }
		let reach = length * progress
		var outside: [CGPoint] = [outer[0]]
		var inside: [CGPoint] = [inner[0]]
		for index in 1..<outer.count {
			let span = distances[index] - distances[index - 1]
			let part = min((reach - distances[index - 1]) / span, 1)
			guard part > 0 else { break }
			outside.append(Self.mix(outer[index - 1], outer[index], part))
			inside.append(Self.mix(inner[index - 1], inner[index], part))
		}
		var path = Path()
		path.addLines(outside + inside.reversed())
		path.closeSubpath()
		return path
	}

	private static func mix(_ a: CGPoint, _ b: CGPoint, _ amount: CGFloat) -> CGPoint {
		CGPoint(x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount)
	}
}
