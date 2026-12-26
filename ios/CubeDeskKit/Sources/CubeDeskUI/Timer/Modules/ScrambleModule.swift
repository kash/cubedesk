import SwiftUI

struct ScrambleModule: View {
	let model: TimerModel

	var body: some View {
		if ScramblePuzzle.supports(model.scramble.typeID) {
			ScramblePuzzle(scramble: model.scramble.text, typeID: model.scramble.typeID, stage: model.scramble.stage)
		} else {
			ModulePlaceholder(model: model, text: "No drawing for this scramble")
		}
	}
}
