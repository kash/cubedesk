import CubeDeskCore
import SwiftUI

struct EventDropdown: View {
	let event: EventType?
	var isInHeader = true
	var filterIDs: [String]?
	let select: (EventType?) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		let events = availableEvents
		Menu {
			Picker("Event", selection: Binding(get: { event?.id }, set: { id in
				Haptics.shared.select()
				select(events.first { $0.id == id })
			})) {
				if filterIDs != nil {
					Label("All events", systemImage: "square.grid.2x2").tag(nil as String?)
				}
				ForEach(events) { option in
					Label { Text(option.name) } icon: { EventIcon.menuImage(for: option) }
						.tag(Optional(option.id))
				}
			}
			.pickerStyle(.inline)
		} label: {
			if isInHeader {
				EventIcon(event: illustration, size: 26)
					.frame(width: 36, height: ControlHeight.small, alignment: .leading)
					.contentShape(.rect.inset(by: -4))
			} else {
				HStack(spacing: Spacing.s) {
					if let event { EventIcon(event: event, size: 22, isLit: true) }
					PickerLabel(event?.name ?? "Deleted event")
				}
				.frame(minHeight: ControlHeight.compact)
				.contentShape(.rect)
			}
		}
		.menuOrder(.fixed)
		.accessibilityLabel(isInHeader ? "Event, \(event?.name ?? "All events")" : event?.name ?? "Deleted event")
		.accessibilityHint("Changes the event")
	}

	private var illustration: EventType {
		if let event { return event }
		if let ids = filterIDs, ids.count == 1, let id = ids.first, let only = model.settings.event(id: id) {
			return only
		}
		return model.settings.currentEvent
	}

	private var availableEvents: [EventType] {
		if let filterIDs {
			return filterIDs.map { model.settings.event(id: $0) ?? EventType(id: $0, name: "Deleted event", scramble: "none") }
		}
		let solved = model.library.eventsSolved.compactMap { model.settings.event(id: $0.eventType) }
		let ids = Set(solved.map(\.id))
		return solved + model.settings.eventTypes.filter { !ids.contains($0.id) }
	}
}
