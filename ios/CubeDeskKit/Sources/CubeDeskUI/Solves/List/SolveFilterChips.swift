import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SolveFilterChips: View {
	@Bindable var list: SolveListModel
	@Environment(AppModel.self) private var model
	@State private var isPickingSession = false

	var body: some View {
		ScrollView(.horizontal, showsIndicators: false) {
			HStack(spacing: Spacing.s) {
				eventChip
				sessionChip
				ActiveFilterChips(list: list)
			}
			.padding(.horizontal, Spacing.l)
		}
		.scrollClipDisabled()
		.sheet(isPresented: $isPickingSession) {
			SessionPickerSheet(selection: list.query.sessionID, makesNewCurrent: false) { session in
				change { $0.sessionID = session.id }
			}
		}
	}

	private var eventChip: some View {
		FilterChip(
			title: list.query.eventType.map { model.settings.event(id: $0)?.name ?? "Deleted event" } ?? "All events",
			isActive: list.query.eventType != nil,
			clear: { change { $0.eventType = nil } }
		) { label in
			Menu {
				Picker("Event", selection: event) {
					Text("All events").tag(String?.none)
					ForEach(events) { event in
						Text(event.name).tag(Optional(event.id))
					}
				}
			} label: {
				label
			}
		}
	}

	private var sessionChip: some View {
		FilterChip(
			title: list.query.sessionID.map { model.library.session(id: $0)?.name ?? "Deleted session" }
				?? "All sessions",
			isActive: list.query.sessionID != nil,
			clear: { change { $0.sessionID = nil } }
		) { label in
			Button { isPickingSession = true } label: { label }
		}
	}

	private var events: [EventType] {
		model.library.eventsSolved.compactMap { model.settings.event(id: $0.eventType) }
	}

	private var event: Binding<String?> {
		Binding { list.query.eventType } set: { event in change { $0.eventType = event } }
	}

	private func change(_ change: (inout SolveQuery) -> Void) {
		withAnimation(Motion.snappy) { change(&list.query) }
	}
}
