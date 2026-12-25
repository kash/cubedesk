import CubeDeskCore
import CubeDeskData
import SwiftUI

struct EventTypesScreen: View {
	@Environment(AppModel.self) private var model
	@State private var isCreating = false
	@State private var eventToDelete: EventType?

	private var events: [EventType] { model.settings.customEventTypes }

	var body: some View {
		SettingsPage("Your own events", subtitle: "For anything that isn't in the list, like 8x8 or relays.") {
			if !events.isEmpty {
				SettingsGroup {
					ForEach(events) { event in
						CustomEventRow(event: event, solves: solveCount(event)) { eventToDelete = event }
					}
				}
			}
			Button("New event") { isCreating = true }.buttonStyle(.secondary)
		}
		.animation(Motion.snappy, value: events)
		.sheet(isPresented: $isCreating) { NewEventTypeSheet() }
		.alert(
			"Delete \(eventToDelete?.name ?? "event")?", isPresented: $eventToDelete.isPresent(), presenting: eventToDelete
		) { event in
			Button("Delete event", role: .destructive) { model.settings.deleteEventType(id: event.id) }
			Button("Cancel", role: .cancel) {}
		} message: {
			Text(consequence(of: $0))
		}
	}

	private func consequence(of event: EventType) -> String {
		let count = solveCount(event)
		return switch count {
		case 0: "You can always make it again."
		case 1: "The solve you did with it stays in its session, but it won't have an event name anymore."
		default: "The \(CountText.solves(count)) you did with it stay in their sessions, but they won't have an event name anymore."
		}
	}

	private func solveCount(_ event: EventType) -> Int {
		model.library.count(SolveFilter(eventType: event.id, fromTimerOnly: false))
	}
}

private struct CustomEventRow: View {
	let event: EventType
	let solves: Int
	let delete: () -> Void

	var body: some View {
		HStack(spacing: Spacing.l) {
			EventIcon(event: event, size: 40)
			SettingLabel(event.name, detail: details)
			Spacer(minLength: 0)
			RowMenu(title: "Options for \(event.name)") { deleteButton }
		}
		.settingRow()
		.contextMenu { deleteButton }
	}

	private var deleteButton: some View {
		Button("Delete", systemImage: "trash", role: .destructive, action: delete)
	}

	private var details: String {
		let scramble = ScrambleType.all.first { $0.id == event.scramble }?.name ?? event.scramble
		let scrambles = event.scramble == "none" ? "No scrambles" : "\(scramble) scrambles"
		return solves == 0 ? scrambles : "\(scrambles), \(CountText.solves(solves))"
	}
}
