import CubeDeskCore
import SwiftUI

struct EventPickerSheet: View {
	let selection: String?
	let onSelect: (EventType) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var bests: [String: Double] = [:]
	@State private var isCreating = false
	@ScaledMetric(relativeTo: .body) private var tileWidth: CGFloat = 78

	var body: some View {
		let solved = model.library.eventsSolved.compactMap { entry in
			model.settings.event(id: entry.eventType).map { (event: $0, count: entry.count) }
		}
		let solvedIDs = Set(solved.map(\.event.id))
		let others = (model.settings.customEventTypes + EventType.defaults).filter { !solvedIDs.contains($0.id) }
		VStack(spacing: 0) {
			ScreenHeader("Events", trailing: {
				HStack(spacing: Spacing.s) {
					IconButton("New event", systemImage: "plus") { isCreating = true }
					IconButton("Close", systemImage: "xmark") { dismiss() }
				}
			})
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.xl)
			ScrollView { list(solved: solved, others: others) }
		}
		.presentationDetents([.medium, .large])
		.presentationBackground(Palette.sheet)
		.sheet(isPresented: $isCreating) { NewEventTypeSheet(onCreate: choose) }
		.task(id: model.library.revision(SolveFilter())) { await loadBests() }
	}

	private func list(solved: [(event: EventType, count: Int)], others: [EventType]) -> some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			if !solved.isEmpty {
				VStack(spacing: 0) {
					ForEach(solved, id: \.event.id) { entry in
						Button { choose(entry.event) } label: {
							SolvedEventRow(
								event: entry.event, solves: entry.count, best: bests[entry.event.id],
								decimals: model.settings.timerDecimalPoints, isSelected: entry.event.id == selection
							)
						}
						.buttonStyle(EventTileStyle())
					}
				}
				.padding(.horizontal, -SolvedEventRow.outset)
			}
			LazyVGrid(columns: [GridItem(.adaptive(minimum: tileWidth), spacing: 0)], spacing: 0) {
				ForEach(others) { event in
					Button { choose(event) } label: { EventTile(event: event, isSelected: event.id == selection) }
						.buttonStyle(EventTileStyle())
				}
			}
			.padding(.horizontal, -Spacing.s)
		}
		.frame(maxWidth: 620)
		.frame(maxWidth: .infinity)
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.xl)
	}

	private func loadBests() async {
		let solves = model.library.solves()
		let events = EventType.defaults + model.settings.customEventTypes
		let breakdown = await Task.detached(priority: .userInitiated) {
			EventBreakdown(solvesNewestFirst: solves, events: events)
		}.value
		if Task.isCancelled { return }
		bests = Dictionary(uniqueKeysWithValues: breakdown.entries.map { ($0.event.id, $0.best.time) })
	}

	private func choose(_ event: EventType) {
		Haptics.shared.select()
		onSelect(event)
		dismiss()
	}
}
