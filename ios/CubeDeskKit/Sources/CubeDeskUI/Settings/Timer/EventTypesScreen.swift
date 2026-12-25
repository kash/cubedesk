import CubeDeskCore
import CubeDeskData
import SwiftUI

struct EventTypesScreen: View {
	@Environment(AppModel.self) private var model
	@State private var isCreating = false
	@State private var eventToDelete: EventType?

	var body: some View {
		List {
			SettingsSection(footer: "Your own events show up in the event list next to the usual ones.") {
				ForEach(model.settings.customEventTypes) { event in
					row(event)
				}
				Button {
					isCreating = true
				} label: {
					Label("New event", systemImage: "plus")
						.foregroundStyle(Palette.text)
						.lineLimit(1)
						.minimumScaleFactor(0.5)
				}
			}
		}
		.settingsList()
		.inlineTitle("Event types")
		.sheet(isPresented: $isCreating) { NewEventTypeSheet() }
		.alert(
			"Delete \(eventToDelete?.name ?? "event")?", isPresented: $eventToDelete.isPresent(), presenting: eventToDelete
		) { event in
			Button("Delete event", role: .destructive) {
				withAnimation { model.settings.deleteEventType(id: event.id) }
			}
			Button("Cancel", role: .cancel) {}
		} message: {
			Text(consequence(of: $0))
		}
	}

	private func row(_ event: EventType) -> some View {
		HStack {
			SettingLabel(event.name, detail: details(event))
			Spacer()
			Menu {
				Button("Delete", systemImage: "trash", role: .destructive) { eventToDelete = event }
			} label: {
				Image(systemName: "ellipsis")
					.foregroundStyle(Palette.secondaryText)
					.frame(width: ControlHeight.compact, height: ControlHeight.compact)
					.contentShape(.rect)
			}
			.accessibilityLabel("Options for \(event.name)")
		}
		.swipeActions {
			Button("Delete", systemImage: "trash") { eventToDelete = event }.tint(Palette.danger)
		}
	}

	private func details(_ event: EventType) -> String {
		let scramble = ScrambleType.all.first { $0.id == event.scramble }?.name ?? event.scramble
		let scrambles = event.scramble == "none" ? "No scrambles" : "\(scramble) scrambles"
		let count = solveCount(event)
		return count == 0 ? scrambles : "\(scrambles), \(CountText.solves(count))"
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
