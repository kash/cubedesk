import SwiftUI

struct StatsHeader: View {
	let event: String
	let session: String?
	let sessions: [StatsPicker.Option]
	let onEvent: () -> Void
	let onSession: (String?) -> Void

	var body: some View {
		let name = sessions.first { $0.id == session }?.name ?? "All sessions"
		HStack(spacing: Spacing.s) {
			Menu {
				Picker("Session", selection: Binding { session } set: { onSession($0) }) {
					Text("All sessions").tag(String?.none)
					ForEach(sessions) { Text($0.name).tag($0.id) }
				}
			} label: {
				PickerLabel(name)
			}
			.menuStyle(.button)
			.accessibilityLabel("Session, \(name)")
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
