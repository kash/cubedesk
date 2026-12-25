import CubeDeskCore
import SwiftUI

struct TimerHeader: View {
	let model: TimerModel

	var body: some View {
		HStack(spacing: Spacing.xs) {
			if model.settings.focusMode {
				Spacer()
				Button(action: leaveFocusMode) {
					Image(systemName: "arrow.down.right.and.arrow.up.left")
						.font(.subheadline.weight(.medium))
						.foregroundStyle(Palette.tertiaryText)
						.frame(width: ControlHeight.compact, height: ControlHeight.compact)
						.contentShape(.rect)
				}
				.accessibilityLabel("Leave focus mode")
			} else {
				picker(model.event.name, isProminent: true, label: "Event") { model.sheet = .events }
					.layoutPriority(1)
				picker(model.library.currentSession?.name ?? "Session", isProminent: false, label: "Session") {
					model.sheet = .sessions
				}
				Spacer(minLength: Spacing.xs)
				TimerAttention(model: model)
				modes
				TimerMenu(model: model)
			}
		}
		.buttonStyle(.plain)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
		.fadesWhileTiming(model)
	}

	private func picker(
		_ title: String, isProminent: Bool, label: String, action: @escaping () -> Void
	) -> some View {
		Button(action: action) {
			HStack(spacing: 5) {
				Text(title)
					.font(isProminent ? .title3.weight(.semibold) : .subheadline.weight(.medium))
					.foregroundStyle(isProminent ? Palette.text : Palette.secondaryText)
					.lineLimit(1)
				Image(systemName: "chevron.down")
					.font(.system(size: 10, weight: .bold))
					.foregroundStyle(Palette.tertiaryText)
			}
			.padding(.horizontal, Spacing.s)
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect)
		}
		.accessibilityLabel("\(label), \(title)")
		.accessibilityHint("Changes the \(label.lowercased())")
	}

	private var modes: some View {
		HStack(spacing: Spacing.s) {
			if model.settings.inspection { mode("eye", "Inspection is on") }
			if model.settings.manualEntry { mode("keyboard", "Manual entry is on") }
		}
		.padding(.trailing, Spacing.xs)
	}

	private func mode(_ symbol: String, _ label: String) -> some View {
		Image(systemName: symbol)
			.font(.footnote)
			.foregroundStyle(Palette.tertiaryText)
			.accessibilityLabel(label)
	}

	private func leaveFocusMode() {
		withAnimation(Motion.smooth) { model.settings.update { $0.focusMode = false } }
	}
}
