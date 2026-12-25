import CubeDeskCore
import SwiftUI

struct TrendSection: View {
	let eventID: String
	let trends: [TrendRange: TrendData]
	@AppStorage("statsTrendRange") private var preferredRange = TrendRange.last500
	@AppStorage("statsHiddenSeries") private var hiddenSeries = ""
	@State private var scrubber = Scrubber()
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	private var ranges: [TrendRange] { TrendRange.allCases.filter { trends[$0] != nil } }

	private var range: TrendRange { trends[preferredRange] == nil ? .all : preferredRange }

	private var hidden: Binding<Set<StatSeries>> {
		Binding {
			Set(hiddenSeries.split(separator: ",").compactMap { StatSeries(rawValue: String($0)) })
		} set: { hidden in
			hiddenSeries = hidden.map(\.rawValue).sorted().joined(separator: ",")
		}
	}

	var body: some View {
		if let data = trends[range] {
			StatsSection("Trend") {
				VStack(alignment: .leading, spacing: Spacing.l) {
					TrendReadout(data: data, scrubber: scrubber, hidden: hidden)
					VStack(spacing: Spacing.s) {
						SettledChart(id: ChartID(eventID: eventID, range: range), value: data) { data in
							TrendPlot(data: data, hidden: hidden.wrappedValue, scrubber: scrubber)
						}
						.frame(height: usesTwoColumns ? 180 : 260)
						.accessibilityElement(children: .ignore)
						.accessibilityLabel("Solve times")
						.accessibilityValue(TrendDescriptor(data: data).summary)
						.accessibilityChartDescriptor(TrendDescriptor(data: data))
						TrendDates(data: data)
					}
					if ranges.count > 1 {
						RangePicker(ranges: ranges, selection: range) { range in
							withAnimation(Motion.fade) { preferredRange = range }
						}
					}
				}
			}
			.onChange(of: ChartID(eventID: eventID, range: range)) { scrubber.clear() }
			.onChange(of: data.moments.count) { scrubber.clear() }
		}
	}
}

private struct ChartID: Hashable {
	let eventID: String
	let range: TrendRange
}

private struct TrendDates: View {
	let data: TrendData

	var body: some View {
		if let start = data.moments.first?.date, let end = data.moments.last?.date {
			let edges = StatsDate.edges(from: start, to: end)
			HStack {
				Text(edges.start)
				Spacer()
				Text(edges.end)
			}
			.font(.caption2)
			.foregroundStyle(Palette.tertiaryText)
			.accessibilityHidden(true)
		}
	}
}
