import CubeDeskCore
import SwiftUI

struct RecordsSheet: View {
	let records: [PersonalRecord]
	@State private var openedSolve: String?

	var body: some View {
		NavigationStack {
			ScrollView {
				LazyVStack(spacing: 0) {
					ForEach(records) { record in
						if record.id != records.first?.id { Hairline() }
						RecordRow(record: record, isStanding: record.id == records.first?.id) { openedSolve = $0 }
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
		.fullScreenCover(isPresented: $openedSolve.isPresent()) {
			if let openedSolve { SolveDetailSheet(solveID: openedSolve) }
		}
	}
}
