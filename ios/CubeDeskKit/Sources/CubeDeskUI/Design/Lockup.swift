import SwiftUI

public struct Lockup: Shape {
	public static let aspectRatio: CGFloat = 2380 / 424

	public init() {}

	public func path(in rect: CGRect) -> Path {
		let scale = min(rect.width / 2380, rect.height / 424)
		let origin = CGPoint(x: rect.midX - 1190 * scale, y: rect.midY - 212 * scale)
		var path = Logomark().path(
			in: CGRect(x: origin.x, y: origin.y, width: 386 * scale, height: 423.1 * scale)
		)
		path.addPath(Wordmark().path(
			in: CGRect(x: origin.x + 516 * scale, y: origin.y + 76 * scale, width: 1863.1 * scale, height: 271.1 * scale)
		))
		return path
	}
}
