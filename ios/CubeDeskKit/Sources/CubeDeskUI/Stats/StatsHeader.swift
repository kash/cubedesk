import SwiftUI

struct StatsHeader: View {
	let event: String
	let session: String
	let onEvent: () -> Void
	let onSession: () -> Void

	var body: some View {
		HStack(spacing: Spacing.s) {
			Button(action: onSession) { PickerLabel(session) }
				.accessibilityLabel("Session, \(session)")
				.accessibilityHint("Changes the session")
			Button(action: onEvent) { PickerLabel(event) }
				.accessibilityLabel("Event, \(event)")
				.accessibilityHint("Changes the event")
				.layoutPriority(1)
			Spacer(minLength: 0)
		}
		.buttonStyle(.outline)
		.frame(height: ControlHeight.compact)
		.padding(.top, Spacing.xs)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}
