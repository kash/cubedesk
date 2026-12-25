import SwiftUI

public extension View {
	func panel(_ shape: some InsettableShape = .rect(cornerRadius: Radius.card, style: .continuous)) -> some View {
		background {
			shape.fill(Palette.surface)
				.overlay {
					shape.strokeBorder(
						LinearGradient(
							colors: [.white.opacity(0.14), .white.opacity(0.02)], startPoint: .top, endPoint: .bottom
						),
						lineWidth: 0.75
					)
				}
		}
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
