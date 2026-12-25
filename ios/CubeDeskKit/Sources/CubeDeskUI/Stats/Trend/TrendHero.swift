import CubeDeskCore
import SwiftUI

struct TrendHero: View {
	let trends: [TrendRange: TrendData]
	let single: StatRecord
	let scrubber: Scrubber
	@AppStorage("statsRange") private var preferredRange = TrendRange.last500
	@AppStorage("statsLine") private var preferredSeries = ""
	@Environment(\.usesTwoColumns) private var usesTwoColumns
	@Environment(\.chartBleed) private var bleed

	private var ranges: [TrendRange] { TrendRange.allCases.filter { trends[$0] != nil } }

	private var range: TrendRange { trends[preferredRange] == nil ? .all : preferredRange }

	private func series(in data: TrendData) -> StatSeries {
		if let chosen = StatSeries(rawValue: preferredSeries), data.lines[chosen] != nil { return chosen }
		return data.series.last { (data.lines[$0]?.span ?? 0) > 0.4 } ?? .single
	}

	var body: some View {
		if let data = trends[range] {
			let series = series(in: data)
			VStack(alignment: .leading, spacing: 0) {
				TrendReadout(data: data, series: series, scrubber: scrubber) { series in
					Haptics.shared.select()
					withAnimation(Motion.smooth) { preferredSeries = series.rawValue }
				}
				.padding(.bottom, usesTwoColumns ? Spacing.l : 28)
				TrendPlot(data: data, series: series, scrubber: scrubber)
					.frame(height: usesTwoColumns ? 150 : 236)
					.padding(.leading, data.isSparse ? 4 : -bleed.leading)
					.padding(.trailing, 5)
					.accessibilityElement(children: .ignore)
					.accessibilityLabel("Solve times, \(data.range.title.lowercased())")
					.accessibilityChartDescriptor(TrendDescriptor(data: data))
				if ranges.count > 1 {
					SegmentedControl(ranges, selection: selectedRange, title: \.label)
						.padding(.top, Spacing.xl)
						.dims(while: scrubber)
				}
			}
			.onChange(of: data.range) { scrubber.clear() }
			.onChange(of: series) { scrubber.clear() }
			.onChange(of: data.solveCount) { scrubber.clear() }
		} else {
			HeroFigure(value: TimeFormat.string(single.best ?? single.now)) {
				Text(single.best == nil ? "No finished solves yet" : "Best single")
			}
		}
	}

	private var selectedRange: Binding<TrendRange> {
		Binding { range } set: { preferredRange = $0 }
	}
}
