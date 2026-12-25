import SwiftUI

struct ScramblePreviewSheet: View {
	let model: TimerModel
	@Environment(\.dismiss) private var dismiss
	@State private var stage: CubeStage?

	var body: some View {
		NavigationStack {
			VStack(spacing: Spacing.xl) {
				if let stage {
					CubeView(stage: stage)
						.frame(maxHeight: 260)
				}
				ScrambleDrawingView(scramble: model.scramble.text, scrambleTypeID: model.scramble.typeID)
					.frame(maxHeight: stage == nil ? 300 : 170)
			}
			.padding(Spacing.xl)
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.navigationTitle("Scrambled \(model.event.name)")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
			}
		}
		.presentationDetents([.large])
		.onAppear(perform: prepare)
	}

	private func prepare() {
		guard let size = ScramblePuzzle.cubeSizes[model.scramble.typeID] else { return }
		let stage = CubeStage(size: size)
		stage.enqueue(model.scramble.text)
		stage.finishTurns()
		self.stage = stage
	}
}
