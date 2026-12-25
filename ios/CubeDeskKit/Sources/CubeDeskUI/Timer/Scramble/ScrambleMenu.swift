import SwiftUI

struct ScrambleMenu: View {
	let model: TimerModel

	private var scramble: ScrambleModel { model.scramble }
	private var isEmpty: Bool { scramble.text.isEmpty }

	var body: some View {
		Button("New scramble", systemImage: "arrow.clockwise", action: scramble.advance)
			.disabled(scramble.isLocked || !scramble.generatesScrambles)
		Button("Previous scramble", systemImage: "arrow.uturn.backward", action: scramble.goBack)
			.disabled(!scramble.hasPrevious)
		Button("Show scrambled puzzle", systemImage: "cube") { model.sheet = .previewScramble }
			.disabled(isEmpty || !ScramblePuzzle.supports(scramble.typeID))
		Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = scramble.text }
			.disabled(isEmpty)
		Button("Edit scramble", systemImage: "pencil") { model.sheet = .editScramble }
			.disabled(model.input == .smartCube || scramble.isLocked)
		Button(
			scramble.isLocked ? "Unlock scramble" : "Lock scramble",
			systemImage: scramble.isLocked ? "lock.open" : "lock", action: scramble.toggleLock
		)
		.disabled(isEmpty)
	}
}
