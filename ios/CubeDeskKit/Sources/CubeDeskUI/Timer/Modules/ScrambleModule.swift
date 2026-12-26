import SwiftUI

struct ScrambleModule: View {
	let model: TimerModel
	@Environment(\.verticalSizeClass) private var height

	var body: some View {
		if ScramblePuzzle.supports(model.scramble.typeID) {
			ScramblePuzzle(scramble: model.scramble.text, typeID: model.scramble.typeID, stage: model.scramble.stage)
				.padding(height == .compact ? Spacing.l : 0)
		} else {
			ModulePlaceholder(model: model, text: "No drawing for this scramble")
		}
	}
}
