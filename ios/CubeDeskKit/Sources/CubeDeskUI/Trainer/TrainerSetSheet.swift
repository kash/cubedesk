import CubeDeskCore
import CubeDeskData
import SwiftUI

struct TrainerSetSheet: View {
	let catalog: TrainerCatalog
	let current: TrainerSet?
	let select: (TrainerSet) -> Void
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		NavigationStack {
			List {
				ForEach(catalog.sets.map(\.event).reduce(into: [EventType]()) { events, event in
					if events.last != event { events.append(event) }
				}) { event in
					Section {
						ForEach(catalog.sets.filter { $0.eventType == event.id }) { set in
							row(set, cases: catalog.bySet[set] ?? [])
						}
					} header: {
						HStack {
							EventIcon(event: event, size: 22, isLit: true)
							Text(event.name)
						}
					}
				}
			}
			.navigationTitle("Algorithm sets")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDragIndicator(.visible)
	}

	private func row(_ set: TrainerSet, cases: [TrainerCase]) -> some View {
		Button {
			select(set)
			dismiss()
		} label: {
			HStack(spacing: Spacing.m) {
				if let example = cases.first {
					TrainerDiagram(algorithm: example).frame(width: 42, height: 42)
				}
				VStack(alignment: .leading, spacing: 3) {
					Text(set.name).font(.headline)
					let learned = cases.count { $0.learningState == .learned }
					let count = cases.count == 1 ? "1 case" : "\(cases.count) cases"
					Text("\(count) · \(learned) learned")
						.font(.subheadline).foregroundStyle(Palette.secondaryText)
				}
				Spacer()
				if set == current {
					Image(systemName: "checkmark").foregroundStyle(Palette.chart)
				}
			}
			.padding(.vertical, Spacing.xs)
			.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.accessibilityAddTraits(set == current ? .isSelected : [])
	}
}
