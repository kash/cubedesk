import CubeDeskCore
import SwiftUI

struct TimerHeader: View {
	let model: TimerModel

	var body: some View {
		HStack(spacing: Spacing.s) {
			if model.settings.focusMode {
				Spacer()
				IconButton("Leave focus mode", systemImage: "arrow.down.right.and.arrow.up.left") {
					withAnimation(Motion.smooth) { model.settings.update { $0.focusMode = false } }
				}
			} else {
				Button { model.sheet = .sessions } label: {
					PickerLabel(model.library.currentSession?.name ?? "Session")
				}
				.accessibilityLabel("Session, \(model.library.currentSession?.name ?? "none")")
				.accessibilityHint("Changes the session")
				Button { model.sheet = .events } label: { PickerLabel(model.event.name) }
					.accessibilityLabel("Event, \(model.event.name)")
					.accessibilityHint("Changes the event")
					.layoutPriority(1)
				Spacer(minLength: 0)
				TimerAttention(model: model)
				TimerMenu(model: model)
			}
		}
		.buttonStyle(.outline)
		.frame(height: ControlHeight.compact)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.fadesWhileTiming(model)
	}
}
