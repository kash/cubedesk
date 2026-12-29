import CubeDeskCore
import SwiftUI

struct TrendHero: View {
	let trends: [TrendRange: TrendData]
	let single: StatRecord
	let scrubber: Scrubber
	@AppStorage("statsRange") private var savedRange = TrendRange.last500
	@AppStorage("statsLine") private var savedSeries = ""
	@State private var chosenRange: TrendRange?
	@State private var chosenSeries: StatSeries?
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	private var ranges: [TrendRange] { TrendRange.allCases.filter { trends[$0] != nil } }

	private var range: TrendRange {
		let range = chosenRange ?? savedRange
		return trends[range] == nil ? .all : range
	}

	private func series(in data: TrendData) -> StatSeries {
		if let chosen = chosenSeries ?? StatSeries(rawValue: savedSeries), data.lines[chosen] != nil { return chosen }
		return data.series.last { (data.lines[$0]?.span ?? 0) > 0.4 } ?? .single
	}

	var body: some View {
		if let data = trends[range] {
			let series = series(in: data)
			VStack(alignment: .leading, spacing: 0) {
				TrendReadout(data: data, series: series, scrubber: scrubber) { series in
					Haptics.shared.select()
					withAnimation(Motion.smooth) { chosenSeries = series }
					savedSeries = series.rawValue
				}
				.padding(.bottom, Spacing.l)
				TrendPlot(data: data, series: series, scrubber: scrubber)
					.frame(height: usesTwoColumns ? 118 : 220)
					.padding(.trailing, TrendScale.labelWidth)
					.accessibilityElement(children: .ignore)
					.accessibilityLabel("Solve times, \(data.range.title.lowercased())")
					.accessibilityChartDescriptor(TrendDescriptor(data: data))
				if ranges.count > 1 {
					Picker("Solve range", selection: selectedRange.animation(Motion.snappy)) {
						ForEach(ranges, id: \.self) { range in
							Text(range.label).tag(range)
						}
					}
					.pickerStyle(.segmented)
					.sensoryFeedback(.selection, trigger: range)
					.padding(.top, Spacing.l)
					.dims(while: scrubber)
				}
			}
			.onChange(of: data.range) { scrubber.clear() }
			.onChange(of: series) { scrubber.clear() }
			.onChange(of: data.solveCount) { scrubber.clear() }
		} else {
			HeroFigure(value: TimeFormat.string(single.best ?? single.now), name: "Single") {
				Text(single.best == nil ? "No finished solves yet" : "Best single")
			}
		}
	}

	private var selectedRange: Binding<TrendRange> {
		Binding {
			range
		} set: { range in
			chosenRange = range
			savedRange = range
		}
	}
}
