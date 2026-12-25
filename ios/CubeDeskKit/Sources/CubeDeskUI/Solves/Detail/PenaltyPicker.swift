import CubeDeskCore
import SwiftUI

struct PenaltyPicker: View {
	let penalty: Solve.Penalty
	let select: (Solve.Penalty) -> Void

	var body: some View {
		Picker("Penalty", selection: Binding { penalty } set: { select($0) }) {
			Text("OK").tag(Solve.Penalty.none)
			Text("+2").tag(Solve.Penalty.plusTwo)
			Text("DNF").tag(Solve.Penalty.dnf)
		}
		.pickerStyle(.segmented)
		.sensoryFeedback(.selection, trigger: penalty)
	}
}
