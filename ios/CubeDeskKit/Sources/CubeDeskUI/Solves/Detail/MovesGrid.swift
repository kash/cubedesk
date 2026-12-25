import SwiftUI

struct MovesGrid: View {
	let moves: String
	var columns = 8
	var fontSize: CGFloat = 18
	@ScaledMetric(relativeTo: .title2) private var scale: CGFloat = 1

	var body: some View {
		let tokens = ScrambleToken.tokens(moves)
		let size = fontSize * min(max(scale, 1), 1.7)
		let rows = (tokens.count + columns - 1) / max(columns, 1)
		Text(tokens.map(\.text).joined(separator: " ")).font(TimerFont.robotoMono.font(size: fontSize, weight: .medium))
			.frame(height: CGFloat(rows) * size * 1.62)
			.accessibilityElement()
			.accessibilityLabel(ScrambleToken.speech(moves))
	}
}
