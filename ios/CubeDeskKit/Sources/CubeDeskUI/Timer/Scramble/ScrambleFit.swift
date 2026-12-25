import SwiftUI

struct ScrambleFit: View {
	private static let smallest: CGFloat = 11
	private static let step: CGFloat = 0.94

	let text: Text
	let font: TimerFont
	@ScaledMetric(relativeTo: .title2) private var largest: CGFloat = 25

	var body: some View {
		ViewThatFits(in: .vertical) {
			ForEach(sizes, id: \.self) { size in
				sized(size).allowsHitTesting(false)
			}
			ScrollView { sized(Self.smallest).frame(maxWidth: .infinity) }
				.scrollEdgeFade(8)
		}
	}

	private var sizes: [CGFloat] {
		Array(sequence(first: min(largest, 44)) { $0 * Self.step }.prefix { $0 > Self.smallest }) + [Self.smallest]
	}

	private func sized(_ size: CGFloat) -> some View {
		text
			.font(font.font(size: size))
			.lineSpacing(size * (size > 18 ? 0.28 : 0.12))
			.fixedSize(horizontal: false, vertical: true)
	}
}
