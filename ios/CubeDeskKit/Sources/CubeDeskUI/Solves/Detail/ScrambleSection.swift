import CubeDeskCore
import SwiftUI

struct ScrambleSection: View {
	let solve: Solve
	@Environment(AppModel.self) private var model

	var body: some View {
		if !solve.scramble.isEmpty {
			DetailSection(title: "Scramble") {
				CopyButton(text: solve.scramble, label: "Copy scramble")
			} content: {
				VStack(alignment: .leading, spacing: Spacing.l) {
					Text(solve.scramble)
						.font(.callout.monospaced())
						.foregroundStyle(Palette.text)
						.lineSpacing(6)
						.textSelection(.enabled)
						.fixedSize(horizontal: false, vertical: true)
					if let type = model.settings.event(id: solve.eventType)?.scramble {
						ScrambleDrawingView(scramble: solve.scramble, scrambleTypeID: type)
							.frame(maxWidth: 280, maxHeight: 210)
							.frame(maxWidth: .infinity)
					}
				}
			}
		}
	}
}
