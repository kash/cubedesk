import SwiftUI

extension View {
	func softTopEdge() -> some View {
		modifier(SoftTopEdge())
	}
}

private struct SoftTopEdge: ViewModifier {
	private static let fade: CGFloat = 20

	func body(content: Content) -> some View {
		edge(content)
			.overlay(alignment: .top) {
				Color.clear
					.frame(height: Self.fade)
					.background {
						LinearGradient(
							stops: [
								.init(color: Palette.canvas, location: 0), .init(color: Palette.canvas.opacity(0.85), location: 0.6),
								.init(color: Palette.canvas.opacity(0), location: 1),
							],
							startPoint: .top, endPoint: .bottom
						)
						.ignoresSafeArea()
					}
					.allowsHitTesting(false)
			}
	}

	@ViewBuilder
	private func edge(_ content: Content) -> some View {
		if #available(iOS 26, *) { content.scrollEdgeEffectStyle(.soft, for: .top) } else { content }
	}
}
