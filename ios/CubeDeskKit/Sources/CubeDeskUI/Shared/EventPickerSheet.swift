import CubeDeskCore
import SwiftUI

struct EventPickerSheet: View {
	let selection: String?
	let onSelect: (EventType) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		VStack(spacing: 0) {
			ScreenHeader("Events")
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.xl)
			ScrollView {
				EventGrid(events: events, selection: selection, choose: choose)
					.padding(.horizontal, Spacing.margin - EventCell.outset)
					.padding(.bottom, Spacing.xl)
			}
		}
		.presentationDetents([.medium, .large])
		.presentationDragIndicator(.visible)
		.presentationBackground(Palette.sheet)
	}

	private var events: [EventType] {
		let solved = model.library.eventsSolved.compactMap { model.settings.event(id: $0.eventType) }
		let solvedIDs = Set(solved.map(\.id))
		return solved + (EventType.defaults + model.settings.customEventTypes).filter { !solvedIDs.contains($0.id) }
	}

	private func choose(_ event: EventType) {
		Haptics.shared.select()
		onSelect(event)
		dismiss()
	}
}
