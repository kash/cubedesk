import CubeDeskCore
import SwiftUI

struct EventPickerSheet: View {
	let selection: String?
	var filterEvents: [EventType]?
	var selectAll: (() -> Void)?
	let onSelect: (EventType) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		VStack(spacing: 0) {
			ScreenHeader("Events")
				.padding(.horizontal, Spacing.sheetMargin)
				.padding(.top, Spacing.xl + Spacing.xs)
			ScrollView {
				if let selectAll {
					Button {
						Haptics.shared.select()
						selectAll()
						dismiss()
					} label: {
						HStack(spacing: Spacing.m) {
							Image(systemName: "square.grid.2x2").frame(width: 28)
							Text("All events")
							Spacer()
							if selection == nil { Image(systemName: "checkmark") }
						}
						.font(.system(.subheadline, weight: .medium))
						.foregroundStyle(Palette.text)
						.frame(minHeight: 52)
						.padding(.horizontal, EventCell.outset)
						.chosen(selection == nil)
						.contentShape(.rect)
					}
					.buttonStyle(PressFadeStyle())
					.padding(.horizontal, Spacing.sheetMargin - EventCell.outset)
				}
				EventGrid(events: events, selection: selection, choose: choose)
					.padding(.horizontal, Spacing.sheetMargin - EventCell.outset)
					.padding(.bottom, Spacing.xl)
			}
		}
		.presentationDetents([filterEvents == nil ? .fraction(0.68) : .height(filterHeight), .large])
		.presentationDragIndicator(.visible)
		.presentationBackground(Palette.sheet)
	}

	private var filterHeight: CGFloat {
		let rows = ((filterEvents?.count ?? 0) + 1) / 2
		return min(580, CGFloat(rows) * 54 + 168)
	}

	private var events: [EventType] {
		if let filterEvents { return filterEvents }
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
