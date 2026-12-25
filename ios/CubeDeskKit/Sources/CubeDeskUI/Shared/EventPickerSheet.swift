import CubeDeskCore
import SwiftUI

struct EventPickerSheet: View {
	let selection: String?
	let onSelect: (EventType) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		let counts = Dictionary(uniqueKeysWithValues: model.library.eventsSolved.map { ($0.eventType, $0.count) })
		NavigationStack {
			ScrollView {
				VStack(alignment: .leading, spacing: Spacing.xl) {
					grid(EventType.defaults, counts: counts)
					if !model.settings.customEventTypes.isEmpty {
						VStack(alignment: .leading, spacing: Spacing.m) {
							Text("Your events")
								.font(.subheadline.weight(.semibold))
								.foregroundStyle(Palette.secondaryText)
							grid(model.settings.customEventTypes, counts: counts)
						}
					}
				}
				.padding(.horizontal, Spacing.l)
				.padding(.bottom, Spacing.xl)
			}
			.navigationTitle("Events")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDetents([.medium, .large])
		.presentationDragIndicator(.visible)
	}

	private func grid(_ events: [EventType], counts: [String: Int]) -> some View {
		LazyVGrid(columns: [GridItem(.adaptive(minimum: columnWidth), spacing: Spacing.s)], spacing: Spacing.s) {
			ForEach(events) { event in
				Button { choose(event) } label: {
					EventTile(event: event, count: counts[event.id] ?? 0, isSelected: event.id == selection)
				}
				.buttonStyle(EventTileStyle())
			}
		}
	}

	@ScaledMetric(relativeTo: .body) private var columnWidth: CGFloat = 104

	private func choose(_ event: EventType) {
		Haptics.shared.select()
		onSelect(event)
		dismiss()
	}
}
