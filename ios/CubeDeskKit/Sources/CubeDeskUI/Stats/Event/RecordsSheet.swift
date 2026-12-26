import CubeDeskCore
import SwiftUI

struct RecordsSheet: View {
	let records: [PersonalRecord]
	@State private var openedSolve: PersonalRecord?

	var body: some View {
		NavigationStack {
			ScrollView {
				LazyVStack(spacing: 0) {
					ForEach(records) { record in
						if record.id != records.first?.id { Hairline() }
						RecordRow(record: record, isStanding: record.id == records.first?.id) { _ in openedSolve = record }
					}
				}
				.padding(.horizontal, Spacing.margin)
			}
			.screenHeader {
				ScreenHeader("Personal bests", subtitle: "\(CountText.number(records.count)) singles")
					.padding(.top, Spacing.m)
			}
		}
		.presentationDragIndicator(.visible)
		.solveCover(item: $openedSolve) { SolveDetailSheet(solveID: $0.solveID) }
	}
}
