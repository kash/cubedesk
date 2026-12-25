import SwiftUI

enum TimerAction: Hashable {
	case plusTwo, dnf, delete, undo
	case editScramble, lockScramble, copyScramble, newScramble
}

struct TimerControl<Label: View>: View {
	let model: TimerModel
	let action: TimerAction
	let title: String
	var isEnabled = true
	var isSelected = false
	@ViewBuilder let label: Label

	var body: some View {
		label
			.opacity(isEnabled ? (model.pressedAction == action ? 0.45 : 1) : 0.25)
			.animation(model.pressedAction == action ? nil : Motion.fade, value: model.pressedAction)
			.allowsHitTesting(false)
			.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { model.touches.controls[action] = $0 }
			.onDisappear { model.touches.controls[action] = nil }
			.accessibilityRepresentation {
				Button(title) { model.perform(action) }
					.disabled(!isEnabled)
					.accessibilityAddTraits(isSelected ? .isSelected : [])
			}
	}
}
