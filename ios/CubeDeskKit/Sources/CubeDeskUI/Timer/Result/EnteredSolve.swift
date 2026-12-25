import CubeDeskCore
import SwiftUI

struct EnteredSolve: View {
	let model: TimerModel
	let solve: Solve

	var body: some View {
		HStack(spacing: Spacing.s) {
			Button("Saved \(TimeFormat.string(solve.time, decimals: model.decimals))") { model.sheet = .solve(solve.id) }
				.buttonStyle(ResultButtonStyle(tint: Palette.text))
				.monospacedDigit()
			Button { model.latest.requestDelete(solve) } label: { Image(systemName: "trash") }
				.buttonStyle(ResultButtonStyle(tint: nil))
				.accessibilityLabel("Delete solve")
		}
	}
}
