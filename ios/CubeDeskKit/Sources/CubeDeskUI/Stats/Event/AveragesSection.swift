import CubeDeskCore
import SwiftUI

struct AveragesSection: View {
	let report: EventReport
	@State private var compared = StatRecord.Moment.now
	@Environment(\.dynamicTypeSize) private var typeSize

	private var records: [StatRecord] { [report.single] + report.averages }

	var body: some View {
		let scale = AverageScale(records, comparing: compared)
		StatsSection("Averages") {
			VStack(alignment: .leading, spacing: 0) {
				grid(scale)
				if let count = report.nextAverageCount { goal(count) }
			}
		}
	}

	private func grid(_ scale: AverageScale) -> some View {
		Grid(alignment: .leading, horizontalSpacing: Spacing.l, verticalSpacing: 0) {
			GridRow {
				Color.clear.frame(width: 1, height: 1)
				Text("Best")
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
				if showsBars { Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
				ChoiceMenu(title: "Compare with", options: [.now, .worst], selection: comparison, name: \.title)
					.gridColumnAlignment(.trailing)
			}
			ForEach(records) { record in
				GridRow {
					AverageRow(record: record, compared: compared, scale: showsBars ? scale : nil)
				}
			}
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}

	private func goal(_ count: Int) -> some View {
		HStack(spacing: Spacing.l) {
			AverageLabel(kind: .average(count))
			Text("\(CountText.solves(count - report.solveCount)) to go")
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.numericText())
		}
		.frame(height: AverageRow.height)
		.accessibilityElement(children: .combine)
	}

	private var showsBars: Bool { !typeSize.isAccessibilitySize }

	private var comparison: Binding<StatRecord.Moment> {
		Binding {
			compared
		} set: { moment in
			Haptics.shared.select()
			withAnimation(Motion.snappy) { compared = moment }
		}
	}
}
