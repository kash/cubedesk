import CubeDeskCore
import SwiftUI

struct EventDropdown: View {
	let event: EventType?
	var isInHeader = true
	var filterIDs: (() -> [String])?
	let select: (EventType?) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		Dropdown(sections: sections) {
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
		.accessibilityLabel(isInHeader ? "Event, \(event?.name ?? "All events")" : event?.name ?? "Deleted event")
		.accessibilityHint("Changes the event")
	}

	private var illustration: EventType {
		if let event { return event }
		if let ids = filterIDs?(), ids.count == 1, let id = ids.first, let only = model.settings.event(id: id) {
			return only
		}
		return model.settings.currentEvent
	}

	private func sections() -> [DropdownSection] {
		var sections: [DropdownSection] = []
		let events: [EventType]
		if let filterIDs {
			let all = DropdownItem(title: "All events", systemImage: "square.grid.2x2", isSelected: event == nil) {
				choose(nil)
			}
			sections.append(DropdownSection(items: [all]))
			events = filterIDs().map { model.settings.event(id: $0) ?? EventType(id: $0, name: "Deleted event", scramble: "none") }
		} else {
			let solved = model.library.eventsSolved.compactMap { model.settings.event(id: $0.eventType) }
			let ids = Set(solved.map(\.id))
			events = solved + model.settings.eventTypes.filter { !ids.contains($0.id) }
		}
		if !events.isEmpty {
			sections.append(DropdownSection(items: events.map { option in
				DropdownItem(title: option.name, event: option, isSelected: option.id == event?.id) { choose(option) }
			}))
		}
		return sections
	}

	private func choose(_ option: EventType?) {
		Haptics.shared.select()
		select(option)
	}
}
