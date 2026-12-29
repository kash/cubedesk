import CubeDeskCore
import SwiftUI

struct PenaltyPicker: View {
	let penalty: Solve.Penalty
	let select: (Solve.Penalty) -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			Text("Penalties")
				.font(.system(.callout))
				.foregroundStyle(Palette.secondaryText)
			Spacer(minLength: 0)
			PenaltyButtons(penalty: penalty) { value in
				Haptics.shared.select()
				withAnimation(Motion.snappy) { select(value) }
			}
		}
		.frame(minHeight: 50)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}

struct PenaltyButtons: View {
	let penalty: Solve.Penalty
	let select: (Solve.Penalty) -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			choice("+2", .plusTwo, tint: Palette.orange, label: "Plus two")
			choice("DNF", .dnf, tint: Palette.red, label: "Did not finish")
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private func choice(_ title: String, _ value: Solve.Penalty, tint: Color, label: String) -> some View {
		let selected = penalty == value
		return Button {
			select(selected ? .none : value)
		} label: {
			Text(title)
				.font(.system(.footnote, weight: .semibold))
				.foregroundStyle(selected ? tint : Palette.text)
				.frame(minWidth: 54, minHeight: 32)
				.background(selected ? tint.opacity(0.16) : Palette.raised, in: .rect(cornerRadius: Radius.control, style: .continuous))
				.frame(minHeight: ControlHeight.compact)
				.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(label)
		.accessibilityAddTraits(selected ? .isSelected : [])
		.accessibilityHint(selected ? "Removes the penalty" : "Applies the penalty")
	}
}
