import SwiftUI

struct Monogram: View {
	let name: String
	@ScaledMetric(relativeTo: .title3) private var size: CGFloat = 44

	var body: some View {
		let size = min(size, 72)
		Text(name.prefix(1).uppercased())
			.font(.system(size: size * 0.38, weight: .semibold))
			.foregroundStyle(Palette.text)
			.frame(width: size, height: size)
			.background(Palette.surface, in: .circle)
			.overlay { Circle().strokeBorder(Palette.border, lineWidth: 1) }
			.accessibilityHidden(true)
	}
}
