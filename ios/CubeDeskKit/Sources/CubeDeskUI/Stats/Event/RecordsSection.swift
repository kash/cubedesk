import CubeDeskCore
import SwiftUI

struct RecordsSection: View {
	let event: EventType
	let report: EventReport
	@Environment(\.dynamicTypeSize) private var typeSize

	private var counts: [Int] {
		EventReport.recordCounts.filter { $0 <= report.solveCount } + [report.nextRecordCount].compactMap(\.self)
	}

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			SingleRecord(event: event, best: report.best)
			if typeSize.isAccessibilitySize {
				ForEach(counts, id: \.self) { record($0, size: 28) }
			} else {
				row(counts.prefix(2), size: 32)
				if counts.count > 2 { row(counts.dropFirst(2), size: 21) }
			}
		}
	}

	private func row(_ counts: ArraySlice<Int>, size: CGFloat) -> some View {
		HStack(alignment: .top, spacing: Spacing.l) {
			ForEach(counts, id: \.self) { record($0, size: size) }
		}
	}

	private func record(_ count: Int, size: CGFloat) -> some View {
		AverageRecord(
			count: count, average: report.average(of: count), missingSolves: count - report.solveCount, size: size
		)
	}
}
