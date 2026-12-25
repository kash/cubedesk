import SwiftUI

struct ScrambleActions: View {
	let model: TimerModel

	var body: some View {
		let isLocked = model.scramble.isLocked
		HStack(spacing: 0) {
			control(.editScramble, "Edit scramble", "pencil")
			control(.lockScramble, isLocked ? "Unlock scramble" : "Lock scramble", isLocked ? "lock.fill" : "lock")
			control(
				.copyScramble, model.hasCopiedScramble ? "Copied" : "Copy scramble",
				model.hasCopiedScramble ? "checkmark" : "square.on.square"
			)
			control(.newScramble, "New scramble", "arrow.clockwise")
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private func control(_ action: TimerAction, _ title: String, _ symbol: String) -> some View {
		TimerControl(model: model, action: action, title: title, isEnabled: model.isEnabled(action)) {
			Image(systemName: symbol)
				.font(.system(size: 15, weight: .medium))
				.foregroundStyle(Palette.text)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: 46, height: ControlHeight.compact)
		}
	}
}
