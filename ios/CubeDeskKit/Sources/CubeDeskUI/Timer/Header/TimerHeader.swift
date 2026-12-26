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
					EventButton(event: model.event) { model.sheet = .events }
					SessionDropdown(
						session: model.library.currentSession, create: { model.sheet = .newSession }
					) { session in
						if let session { model.library.switchSession(to: session.id) }
					}
					Spacer(minLength: Spacing.s)
					TimerModes(model: model)
					TimerAttention(model: model)
					TimerMenu(model: model)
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
