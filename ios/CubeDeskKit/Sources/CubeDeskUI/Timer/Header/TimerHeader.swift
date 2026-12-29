import CubeDeskCore
import SwiftUI

struct TimerHeader: View {
	let model: TimerModel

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
				HStack(spacing: 0) {
					EventDropdown(event: model.event) { event in
						if let event { model.settings.update { $0.eventType = event.id } }
					}
					SessionDropdown(
						session: model.library.currentSession, allowsAll: false,
						manage: { model.sheet = .sessions }, create: { model.sheet = .newSession }
					) { session in
						if let session { model.library.switchSession(to: session.id) }
					}
					Spacer(minLength: Spacing.s)
					TimerModes(model: model)
					TimerAttention(model: model)
					TimerMenu(model: model)
					IconButton("Settings", systemImage: "gearshape") { model.app.showsSettings = true }
				}
				.transition(.opacity)
			}
		}
		.frame(maxWidth: .infinity, alignment: .trailing)
		.frame(height: ControlHeight.compact)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.fadesWhileTiming(model)
	}
}
