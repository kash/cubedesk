import SwiftUI

public extension View {
	func panel(radius: CGFloat = Radius.card) -> some View {
		let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
		return background(Palette.card, in: shape)
			.overlay { shape.strokeBorder(Palette.line, lineWidth: 1).allowsHitTesting(false) }
	}
}
