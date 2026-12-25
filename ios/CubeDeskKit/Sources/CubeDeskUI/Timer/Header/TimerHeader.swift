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
					Button { model.sheet = .events } label: {
						EventIcon(event: model.event, size: 26)
							.frame(width: 36, height: ControlHeight.small, alignment: .leading)
							.contentShape(.rect.inset(by: -4))
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityLabel("Event, \(model.event.name)")
					.accessibilityHint("Changes the event")
					TimerSessionMenu(model: model)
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
