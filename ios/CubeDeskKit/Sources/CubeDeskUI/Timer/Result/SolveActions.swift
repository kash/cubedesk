import CubeDeskCore
import SwiftUI

struct SolveActions: View {
	let model: TimerModel
	let solve: Solve

	var body: some View {
		HStack(spacing: Spacing.s) {
			Button("+2") { model.latest.toggle(.plusTwo, on: solve) }
				.buttonStyle(ResultButtonStyle(tint: solve.plusTwo ? Palette.orange : nil))
				.accessibilityLabel("Plus two")
				.accessibilityAddTraits(solve.plusTwo ? .isSelected : [])
			Button("DNF") { model.latest.toggle(.dnf, on: solve) }
				.buttonStyle(ResultButtonStyle(tint: solve.dnf ? Palette.red : nil))
				.accessibilityLabel("Did not finish")
				.accessibilityAddTraits(solve.dnf ? .isSelected : [])
			Button { model.latest.requestDelete(solve) } label: { Image(systemName: "trash") }
				.buttonStyle(ResultButtonStyle(tint: nil))
				.accessibilityLabel("Delete solve")
		}
	}
}

struct ResultButtonStyle: ButtonStyle {
	let tint: Color?

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.subheadline.weight(.semibold))
			.foregroundStyle(tint ?? Palette.secondaryText)
			.lineLimit(1)
			.fixedSize()
			.dynamicTypeSize(...DynamicTypeSize.accessibility1)
			.padding(.horizontal, Spacing.l)
			.frame(minWidth: 60, minHeight: 36)
			.background(
				tint.map { $0 == Palette.text ? Palette.surface : $0.opacity(0.16) } ?? Palette.surface, in: .capsule
			)
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect)
			.scaleEffect(configuration.isPressed ? 0.95 : 1)
			.animation(Motion.press, value: configuration.isPressed)
	}
}
