import CubeDeskCore
import SwiftUI

struct SolveActions: View {
	let model: TimerModel
	let solve: Solve

	var body: some View {
		HStack(spacing: Spacing.xs) {
			TimerControl(model: model, action: .plusTwo, title: "Plus two", isSelected: solve.plusTwo) {
				label(Text("+2"), tint: solve.plusTwo ? Palette.orange : nil)
			}
			TimerControl(model: model, action: .dnf, title: "Did not finish", isSelected: solve.dnf) {
				label(Text("DNF"), tint: solve.dnf ? Palette.red : nil)
			}
			TimerControl(model: model, action: .delete, title: "Delete solve") {
				label(Image(systemName: "xmark"), tint: nil)
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private func label(_ content: some View, tint: Color?) -> some View {
		content
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(tint ?? Palette.secondaryText)
			.frame(minWidth: 56, minHeight: ControlHeight.compact)
	}
}
