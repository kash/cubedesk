import CubeDeskCore
import SwiftUI

struct TimerHeader: View {
	let model: TimerModel
	var showsModes = false

	var body: some View {
		ZStack(alignment: .trailing) {
			if model.settings.focusMode {
				Button { model.setFocusMode(false) } label: {
					IconButtonLabel(systemImage: "arrow.down.right.and.arrow.up.left").opacity(0.4)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel("Leave focus mode")
				.transition(.opacity)
			} else {
				HStack(spacing: Spacing.s) {
					Button { model.sheet = .sessions } label: {
						PickerLabel(model.library.currentSession?.name ?? "Session")
					}
					.accessibilityLabel("Session, \(model.library.currentSession?.name ?? "none")")
					.accessibilityHint("Changes the session")
					Button { model.sheet = .events } label: { PickerLabel(model.event.name) }
						.accessibilityLabel("Event, \(model.event.name)")
						.accessibilityHint("Changes the event")
					Spacer(minLength: 0)
					if showsModes { TimerModes(model: model) }
					TimerAttention(model: model)
					TimerMenu(model: model)
				}
				.buttonStyle(.outline)
				.transition(.opacity)
			}
		}
		.frame(maxWidth: .infinity, alignment: .trailing)
		.frame(height: ControlHeight.compact)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.fadesWhileTiming(model)
	}
}
