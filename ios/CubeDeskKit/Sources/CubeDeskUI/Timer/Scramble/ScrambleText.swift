import SwiftUI

struct ScrambleText: View {
	let model: TimerModel
	let largest: CGFloat

	private var scramble: ScrambleModel { model.scramble }

	var body: some View {
		ZStack {
			if model.input == .smartCube, model.cube.isConnected {
				SmartScramble(model: model, largest: largest)
					.frame(minHeight: largest * 2.9)
			} else if scramble.text.isEmpty {
				Text(scramble.isGenerating ? "Scrambling" : "No scramble")
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.tertiaryText)
					.frame(minHeight: scramble.isGenerating ? largest * 2.9 : nil)
			} else {
				ScrambleLines(tokens: ScrambleToken.tokens(scramble.text), typeID: scramble.typeID, font: model.font, largest: largest)
					.id(scramble.text)
					.transition(.opacity)
					.accessibilityElement(children: .ignore)
					.accessibilityLabel(
						"Scramble\(scramble.isLocked ? ", locked" : ""), \(ScrambleToken.speech(scramble.text))"
					)
					.accessibilityIdentifier("scramble")
			}
		}
		.animation(Motion.fade, value: scramble.text)
	}
}
