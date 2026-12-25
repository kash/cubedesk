import SwiftUI

public extension View {
	func chosen(_ isChosen: Bool, radius: CGFloat = 14) -> some View {
		background(Palette.white.opacity(isChosen ? 0.08 : 0), in: .rect(cornerRadius: radius, style: .continuous))
	}

	func panel(radius: CGFloat = Radius.card) -> some View {
		let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
		return background(Palette.card, in: shape)
			.overlay { shape.strokeBorder(Palette.line, lineWidth: 1).allowsHitTesting(false) }
	}
}
