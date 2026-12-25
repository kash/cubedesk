import CubeDeskCore
import SwiftUI

struct SolveActions: View {
	let model: TimerModel
	let solve: Solve

	var body: some View {
		HStack(spacing: Spacing.s) {
			Button("+2") { model.latest.toggle(.plusTwo, on: solve) }
				.buttonStyle(ToggleButtonStyle(isOn: solve.plusTwo, tint: Palette.orange))
				.accessibilityLabel("Plus two")
				.accessibilityAddTraits(solve.plusTwo ? .isSelected : [])
			Button("DNF") { model.latest.toggle(.dnf, on: solve) }
				.buttonStyle(ToggleButtonStyle(isOn: solve.dnf, tint: Palette.red))
				.accessibilityLabel("Did not finish")
				.accessibilityAddTraits(solve.dnf ? .isSelected : [])
			Button { model.latest.requestDelete(solve) } label: { Image(systemName: "trash") }
				.buttonStyle(ToggleButtonStyle(isOn: false))
				.frame(width: ControlHeight.regular)
				.padding(.leading, Spacing.s)
				.accessibilityLabel("Delete solve")
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}
