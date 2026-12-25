import CubeDeskCore
import SwiftUI

struct PenaltyPicker: View {
	let penalty: Solve.Penalty
	let select: (Solve.Penalty) -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			choice("OK", .none, tint: nil, label: "No penalty")
				.background(penalty == .none ? Palette.pressed : .clear, in: .capsule)
			choice("+2", .plusTwo, tint: Palette.orange, label: "Plus two")
			choice("DNF", .dnf, tint: Palette.red, label: "Did not finish")
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private func choice(_ title: String, _ value: Solve.Penalty, tint: Color?, label: String) -> some View {
		Button(title) {
			if value == penalty { return }
			Haptics.shared.select()
			withAnimation(Motion.snappy) { select(value) }
		}
		.buttonStyle(ToggleButtonStyle(isOn: tint != nil && value == penalty, tint: tint ?? Palette.white))
		.accessibilityLabel(label)
		.accessibilityAddTraits(value == penalty ? .isSelected : [])
	}
}
