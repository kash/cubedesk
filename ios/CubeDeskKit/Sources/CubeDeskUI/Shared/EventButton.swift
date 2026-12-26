import CubeDeskCore
import SwiftUI

struct EventButton: View {
	let event: EventType?
	let action: () -> Void

	var body: some View {
		Button(action: action) {
			Group {
				if let event {
					EventIcon(event: event, size: 26)
				} else {
					Image(systemName: "square.grid.2x2")
						.font(.system(size: 21, weight: .medium))
						.foregroundStyle(Palette.text)
						.frame(width: 26)
				}
			}
			.frame(width: 36, height: ControlHeight.small, alignment: .leading)
			.contentShape(.rect.inset(by: -4))
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("Event, \(event?.name ?? "All events")")
		.accessibilityHint("Changes the event")
	}
}
