import SwiftUI

public extension View {
	func panel(radius: CGFloat = Radius.card) -> some View {
		let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
		return background(Palette.card, in: shape)
			.overlay { shape.strokeBorder(Palette.line, lineWidth: 1).allowsHitTesting(false) }
	}

	func glass(in shape: some Shape = .capsule, isInteractive: Bool = false) -> some View {
		modifier(GlassModifier(shape: AnyShape(shape), isInteractive: isInteractive))
	}
}

private struct GlassModifier: ViewModifier {
	let shape: AnyShape
	let isInteractive: Bool
	@Environment(\.accessibilityReduceTransparency) private var reduceTransparency

	func body(content: Content) -> some View {
		if reduceTransparency {
			content.background(Palette.raised, in: shape)
		} else if #available(iOS 26, *) {
			content.glassEffect(isInteractive ? .regular.interactive() : .regular, in: shape)
		} else {
			content
				.background(.ultraThinMaterial, in: shape)
				.overlay {
					shape.stroke(
						LinearGradient(
							colors: [.white.opacity(0.22), .white.opacity(0.05)],
							startPoint: .top,
							endPoint: .bottom
						),
						lineWidth: 0.75
					)
				}
				.environment(\.colorScheme, .dark)
		}
	}
}
