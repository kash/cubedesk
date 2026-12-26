import SwiftUI

public struct Logomark: Shape {
	static let size = SIMD2<Float>(386, 423.1)
	public static let aspectRatio: CGFloat = 386 / 423.1

	public init() {}

	public func path(in rect: CGRect) -> Path {
		let scale = min(rect.width / 386, rect.height / 423.1)
		let origin = CGPoint(x: rect.midX - 193 * scale, y: rect.midY - 211.55 * scale)
		var path = Path()
		for outline in Self.outlines {
			path.addLines(outline.map { CGPoint(x: origin.x + $0.x * scale, y: origin.y + $0.y * scale) })
			path.closeSubpath()
		}
		return path
	}

	private static let outlines: [[CGPoint]] = [
		[CGPoint(x: 193, y: 0), CGPoint(x: 379, y: 93), CGPoint(x: 193, y: 186), CGPoint(x: 7, y: 93)],
		[CGPoint(x: 193, y: 55.04), CGPoint(x: 117.08, y: 93), CGPoint(x: 193, y: 130.96), CGPoint(x: 268.92, y: 93)],
		[
			CGPoint(x: 0, y: 114.1), CGPoint(x: 182, y: 205.1), CGPoint(x: 182, y: 265.47), CGPoint(x: 54, y: 201.47),
			CGPoint(x: 54, y: 298.72), CGPoint(x: 182, y: 362.72), CGPoint(x: 182, y: 423.1), CGPoint(x: 0, y: 332.1),
		],
		[CGPoint(x: 204, y: 205.1), CGPoint(x: 386, y: 114.1), CGPoint(x: 386, y: 332.1), CGPoint(x: 204, y: 423.1)],
		[CGPoint(x: 258, y: 238.47), CGPoint(x: 258, y: 335.72), CGPoint(x: 332, y: 298.72), CGPoint(x: 332, y: 201.47)],
	]
}
