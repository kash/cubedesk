import SwiftUI

struct Monogram: View {
	let name: String
	@ScaledMetric(relativeTo: .title3) private var size: CGFloat = 60

	var body: some View {
		let size = min(size, 88)
		Text(name.prefix(1).uppercased())
			.font(.system(size: size * 0.42, weight: .bold))
			.foregroundStyle(Palette.onAccent)
			.frame(width: size, height: size)
			.background(Palette.text, in: .circle)
			.accessibilityHidden(true)
	}
}
