import SwiftUI

public extension View {
	func cardSurface(padding: CGFloat = Spacing.l, radius: CGFloat = Radius.card) -> some View {
		self
			.padding(padding)
			.frame(maxWidth: .infinity, alignment: .leading)
			.background(Palette.surface, in: .rect(cornerRadius: radius, style: .continuous))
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
		} else if #available(iOS 26, macOS 26, *) {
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
