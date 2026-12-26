import SwiftUI

struct MovesText: View {
	let moves: String
	let font: TimerFont

	var body: some View {
		Text(moves)
			.font(font.font(size: 15, relativeTo: .subheadline))
			.foregroundStyle(Palette.text)
			.lineSpacing(6)
			.textSelection(.enabled)
			.fixedSize(horizontal: false, vertical: true)
			.frame(maxWidth: .infinity, alignment: .leading)
			.accessibilityLabel(ScrambleToken.speech(moves))
	}
}
