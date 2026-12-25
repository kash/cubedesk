import CubeDeskCore
import SwiftUI

struct SolveMenu: View {
	let model: TimerModel
	let solve: Solve

	var body: some View {
		Toggle("+2", systemImage: "plus", isOn: penalty(.plusTwo))
		Toggle("DNF", systemImage: "xmark", isOn: penalty(.dnf))
		Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
			.disabled(solve.scramble.isEmpty)
		Divider()
		Button("Delete solve", systemImage: "trash", role: .destructive) { model.library.deleteSolve(solve.id) }
	}

	private func penalty(_ penalty: Solve.Penalty) -> Binding<Bool> {
		Binding {
			solve.penalty == penalty
		} set: { isOn in
			model.library.setPenalty(isOn ? penalty : .none, forSolve: solve.id)
		}
	}
}
