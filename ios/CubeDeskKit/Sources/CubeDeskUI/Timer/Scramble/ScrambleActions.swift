import SwiftUI

struct ScrambleActions: View {
	let model: TimerModel
	@State private var hasCopied = false

	private var scramble: ScrambleModel { model.scramble }

	var body: some View {
		HStack(spacing: 0) {
			action("Edit scramble", "pencil", isEnabled: model.input != .smartCube && !scramble.isLocked) {
				model.sheet = .editScramble
			}
			action(
				scramble.isLocked ? "Unlock scramble" : "Lock scramble", scramble.isLocked ? "lock.fill" : "lock",
				isEnabled: !scramble.text.isEmpty, run: scramble.toggleLock
			)
			action(
				hasCopied ? "Copied" : "Copy scramble", hasCopied ? "checkmark" : "square.on.square",
				isEnabled: !scramble.text.isEmpty, run: copy
			)
			action(
				"New scramble", "arrow.clockwise", isEnabled: !scramble.isLocked && scramble.generatesScrambles,
				run: scramble.advance
			)
			.contextMenu {
				Button("Previous scramble", systemImage: "arrow.uturn.backward", action: scramble.goBack)
					.disabled(!scramble.hasPrevious)
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private func action(
		_ title: String, _ symbol: String, isEnabled: Bool, run: @escaping () -> Void
	) -> some View {
		Button {
			Haptics.shared.select()
			run()
		} label: {
			Image(systemName: symbol)
				.font(.system(size: 15, weight: .medium))
				.foregroundStyle(Palette.text)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: 46, height: ControlHeight.compact)
				.contentShape(.rect)
				.opacity(isEnabled ? 1 : 0.25)
		}
		.buttonStyle(PressFadeStyle())
		.disabled(!isEnabled)
		.accessibilityLabel(title)
	}

	private func copy() {
		UIPasteboard.general.string = scramble.text
		withAnimation(Motion.snappy) { hasCopied = true }
		Task {
			try? await Task.sleep(for: .seconds(1.4))
			withAnimation(Motion.snappy) { hasCopied = false }
		}
	}
}
