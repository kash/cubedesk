import SwiftUI

struct ScrambleText: View {
	let model: TimerModel

	private var displayedText: String {
		ScrambleFormat.display(
			model.scramble.text, typeID: model.scramble.typeID, isMonospaced: ScrambleFormat.isMonospaced(model.font)
		)
	}

	var body: some View {
		ZStack {
			if !model.scramble.text.isEmpty {
				ScrambleFit(text: Text(displayedText), font: model.font)
					.id(model.scramble.text)
			} else {
				Text(model.scramble.isGenerating ? "Scrambling" : "No scramble")
					.font(.body)
					.foregroundStyle(Palette.tertiaryText)
					.allowsHitTesting(false)
			}
		}
		.multilineTextAlignment(.center)
		.foregroundStyle(Palette.text)
		.accessibilityElement(children: .combine)
		.accessibilityLabel("Scramble, \(ScrambleFormat.speech(model.scramble.text))")
		.accessibilityIdentifier("scramble")
	}
}
