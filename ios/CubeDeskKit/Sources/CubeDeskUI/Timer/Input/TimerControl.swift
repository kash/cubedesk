import SwiftUI

enum TimerAction: Hashable {
	case plusTwo, dnf, delete
	case editScramble, lockScramble, copyScramble, newScramble
}

struct TimerControl<Label: View>: View {
	let model: TimerModel
	let action: TimerAction
	let title: String
	var isEnabled = true
	var isSelected = false
	@ViewBuilder let label: Label
	@State private var frame = CGRect.zero

	var body: some View {
		label
			.opacity(isEnabled ? (model.pressedAction == action ? 0.45 : 1) : 0.25)
			.animation(model.pressedAction == action ? nil : Motion.fade, value: model.pressedAction)
			.allowsHitTesting(false)
			.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { place($0) }
			.onAppear { if frame != .zero { place(frame) } }
			.onDisappear { model.touches.controls[action] = nil }
			.accessibilityRepresentation {
				Button { model.perform(action) } label: {
					Color.clear.frame(width: frame.width, height: frame.height).contentShape(.rect)
				}
				.accessibilityLabel(title)
					.disabled(!isEnabled)
					.accessibilityAddTraits(isSelected ? .isSelected : [])
			}
	}

	private func place(_ frame: CGRect) {
		self.frame = frame
		model.touches.controls[action] = frame
	}
}
