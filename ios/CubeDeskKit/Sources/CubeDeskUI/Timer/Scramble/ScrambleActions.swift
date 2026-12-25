import SwiftUI

struct ScrambleActions: View {
	let model: TimerModel
	@State private var hasCopied = false

	private var scramble: ScrambleModel { model.scramble }
	private var isSmart: Bool { model.input == .smartCube }

	var body: some View {
		HStack(spacing: 0) {
			action("Previous scramble", "chevron.left", isEnabled: scramble.hasPrevious, run: scramble.goBack)
			action(
				"New scramble", "arrow.clockwise", isEnabled: !scramble.isLocked && scramble.generatesScrambles,
				run: scramble.advance
			)
			action(
				hasCopied ? "Copied" : "Copy scramble", hasCopied ? "checkmark" : "doc.on.doc",
				isEnabled: !scramble.text.isEmpty, run: copy
			)
			action("Show scrambled puzzle", "cube", isEnabled: ScramblePuzzle.supports(scramble.typeID)) {
				model.sheet = .previewScramble
			}
			action("Edit scramble", "pencil", isEnabled: !isSmart && !scramble.isLocked) { model.sheet = .editScramble }
			action(
				scramble.isLocked ? "Unlock scramble" : "Lock scramble", scramble.isLocked ? "lock.fill" : "lock",
				isEnabled: !scramble.text.isEmpty, run: scramble.toggleLock
			)
		}
		.padding(.horizontal, Spacing.xs)
		.glass()
	}

	private func action(
		_ title: String, _ symbol: String, isEnabled: Bool, run: @escaping () -> Void
	) -> some View {
		Button {
			Haptics.shared.select()
			run()
		} label: {
			Image(systemName: symbol)
				.font(.callout.weight(.medium))
				.foregroundStyle(Palette.text)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: 50, height: ControlHeight.compact)
				.contentShape(.rect)
				.opacity(isEnabled ? 1 : 0.3)
		}
		.buttonStyle(.plain)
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
