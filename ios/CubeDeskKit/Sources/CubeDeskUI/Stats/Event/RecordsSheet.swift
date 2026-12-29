import CubeDeskCore
import SwiftUI

struct RecordsSheet: View {
	let records: [PersonalRecord]
	@State private var openedSolve: PersonalRecord?

	var body: some View {
		NavigationStack {
			ScrollView {
				LazyVStack(alignment: .leading, spacing: 0) {
					Text("\(CountText.number(records.count)) singles")
						.font(.callout)
						.foregroundStyle(Palette.secondaryText)
						.padding(.bottom, Spacing.m)
					ForEach(records) { record in
						if record.id != records.first?.id { Hairline() }
						RecordRow(record: record, isStanding: record.id == records.first?.id) { _ in openedSolve = record }
					}
				}
				.padding(.horizontal, Spacing.margin)
			}
			.navigationTitle("Personal bests")
			.navigationBarTitleDisplayMode(.large)
			.toolbar { CloseSheetButton() }
		}
		.presentationDragIndicator(.visible)
		.sheet(item: $openedSolve) { SolveDetailSheet(solveID: $0.solveID) }
	}
}
