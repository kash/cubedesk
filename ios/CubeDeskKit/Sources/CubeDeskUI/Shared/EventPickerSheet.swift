import CubeDeskCore
import SwiftUI

struct EventPickerSheet: View {
	private struct SolvedEvent: Identifiable {
		let event: EventType
		let count: Int

		var id: String { event.id }
	}

	let selection: String?
	let onSelect: (EventType) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var bests: [String: Double] = [:]
	@State private var isCreating = false

	var body: some View {
		VStack(spacing: 0) {
			ScreenHeader("Events", trailing: {
				HStack(spacing: Spacing.s) {
					IconButton("New event", systemImage: "plus") { isCreating = true }
					IconButton("Close", systemImage: "xmark") { dismiss() }
				}
			})
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.xl)
			ScrollView { events }
		}
		.presentationDetents([.medium, .large])
		.presentationBackground(Palette.sheet)
		.sheet(isPresented: $isCreating) { NewEventTypeSheet(onCreate: choose) }
		.task(id: model.library.revision(SolveFilter())) { await loadBests() }
	}

	private var events: some View {
		let solved = model.library.eventsSolved.compactMap { entry in
			model.settings.event(id: entry.eventType).map { SolvedEvent(event: $0, count: entry.count) }
		}
		let solvedIDs = Set(solved.map(\.id))
		let others = (model.settings.customEventTypes + EventType.defaults).filter { !solvedIDs.contains($0.id) }
		return VStack(alignment: .leading, spacing: Spacing.s) {
			VStack(spacing: 0) {
				ForEach(Array(solved.enumerated()), id: \.element.id) { index, entry in
					if index > 0 {
						Hairline()
							.padding(.horizontal, EventCell<EmptyView>.outset)
							.opacity([solved[index - 1].id, entry.id].contains(selection) ? 0 : 1)
					}
					Button { choose(entry.event) } label: { row(entry) }.buttonStyle(PressFadeStyle())
				}
			}
			if !solved.isEmpty, !others.isEmpty {
				Hairline().padding(.horizontal, EventCell<EmptyView>.outset)
			}
			EventGrid(events: others, selection: selection, choose: choose)
		}
		.padding(.horizontal, Spacing.margin - EventCell<EmptyView>.outset)
		.padding(.bottom, Spacing.xl)
	}

	private func row(_ entry: SolvedEvent) -> some View {
		EventCell(event: entry.event, detail: CountText.solves(entry.count), isSelected: entry.id == selection) {
			if let best = bests[entry.id] {
				VStack(alignment: .trailing, spacing: 2) {
					Text(TimeFormat.string(best, decimals: model.settings.timerDecimalPoints))
						.font(.system(.body, weight: .medium).monospacedDigit())
						.foregroundStyle(Palette.text)
					Text("best").font(.footnote).foregroundStyle(Palette.secondaryText)
				}
				.lineLimit(1)
				.fixedSize()
				.transition(.opacity)
			}
		}
	}

	private func loadBests() async {
		let solves = model.library.solves()
		let events = EventType.defaults + model.settings.customEventTypes
		let breakdown = await Task.detached(priority: .userInitiated) {
			EventBreakdown(solvesNewestFirst: solves, events: events)
		}.value
		if Task.isCancelled { return }
		bests = Dictionary(uniqueKeysWithValues: breakdown.entries.map { ($0.id, $0.best.time) })
	}

	private func choose(_ event: EventType) {
		Haptics.shared.select()
		onSelect(event)
		dismiss()
	}
}
