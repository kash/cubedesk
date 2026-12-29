import SwiftUI

struct ScrambleModule: View {
	let model: TimerModel
	var alongsideStats = false
	@Environment(\.verticalSizeClass) private var height

	var body: some View {
		if model.scramble.isGenerating {
			Color.clear
		} else if ScramblePuzzle.supports(model.scramble.typeID) {
			ScramblePuzzle(scramble: model.scramble.text, typeID: model.scramble.typeID)
				.padding(height == .compact && !alongsideStats ? Spacing.l : 0)
		} else if alongsideStats {
			VStack(spacing: Spacing.s) {
				EventIcon(event: model.event, size: 40)
				Text("No preview")
					.font(.footnote)
					.foregroundStyle(Palette.secondaryText)
			}
			.frame(maxWidth: .infinity)
		} else {
			ModulePlaceholder(model: model, text: "No drawing for this scramble")
		}
	}
}
