import CubeDeskCore
import SwiftUI

struct SolveActions: View {
	let model: TimerModel
	let solve: Solve

	var body: some View {
		HStack(spacing: Spacing.xs) {
			Button("+2") { model.latest.toggle(.plusTwo, on: solve) }
				.buttonStyle(SolveActionStyle(tint: solve.plusTwo ? Palette.orange : nil))
				.accessibilityLabel("Plus two")
				.accessibilityAddTraits(solve.plusTwo ? .isSelected : [])
			Button("DNF") { model.latest.toggle(.dnf, on: solve) }
				.buttonStyle(SolveActionStyle(tint: solve.dnf ? Palette.red : nil))
				.accessibilityLabel("Did not finish")
				.accessibilityAddTraits(solve.dnf ? .isSelected : [])
			Button { model.latest.requestDelete(solve) } label: { Image(systemName: "xmark") }
				.buttonStyle(SolveActionStyle(tint: nil))
				.accessibilityLabel("Delete solve")
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}

private struct SolveActionStyle: ButtonStyle {
	let tint: Color?

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(tint ?? Palette.secondaryText)
			.frame(minWidth: 56, minHeight: ControlHeight.compact)
			.contentShape(.rect)
			.opacity(configuration.isPressed ? 0.5 : 1)
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
	}
}
