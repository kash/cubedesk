import SwiftUI

struct ScrambleMoves: View {
	let model: TimerModel
	let columns: Int?

	private var scramble: ScrambleModel { model.scramble }

	var body: some View {
		ZStack(alignment: .leading) {
			if model.input == .smartCube, model.cube.isConnected {
				SmartScramble(model: model, columns: columns)
			} else if scramble.text.isEmpty {
				Text(scramble.isGenerating ? "Scrambling" : "No scramble")
					.font(.system(.title3, weight: .semibold))
					.foregroundStyle(Palette.tertiaryText)
					.allowsHitTesting(false)
			} else {
				ScrambleGrid(
					tokens: ScrambleToken.tokens(scramble.text), preferredColumns: columns,
					fixedColumns: scramble.typeID == "minx" ? 11 : nil
				)
				.id(scramble.text)
				.transition(.opacity)
				.allowsHitTesting(false)
			}
		}
		.overlay(alignment: .topTrailing) {
			if scramble.isLocked {
				Image(systemName: "lock.fill")
					.font(.system(size: 13, weight: .semibold))
					.foregroundStyle(Palette.secondaryText)
					.accessibilityHidden(true)
			}
		}
		.animation(Motion.fade, value: scramble.text)
		.accessibilityElement(children: .combine)
		.accessibilityLabel(
			"Scramble\(scramble.isLocked ? ", locked" : ""), \(ScrambleToken.speech(scramble.text))"
		)
		.accessibilityAddTraits(.isButton)
		.accessibilityHint("Shows scramble actions")
		.accessibilityAction { withAnimation(Motion.snappy) { model.showsScrambleActions.toggle() } }
		.accessibilityIdentifier("scramble")
	}
}
