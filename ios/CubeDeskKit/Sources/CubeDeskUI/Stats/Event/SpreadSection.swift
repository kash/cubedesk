import CubeDeskCore
import SwiftUI

struct SpreadSection: View {
	let histogram: TimeHistogram
	let average: Double?
	@State private var chosenTime: Double?

	private var stop: Int? {
		histogram.stops.firstIndex { $0.time == chosenTime }
			?? average.flatMap(histogram.stop(notAbove:)) ?? histogram.stops.indices.first
	}

	var body: some View {
		if let stop {
			StatsSection("Spread") {
				VStack(alignment: .leading, spacing: Spacing.l) {
					share(at: histogram.stops[stop])
					VStack(spacing: Spacing.s) {
						SpreadPlot(histogram: histogram, average: average, stop: stop, onMove: move)
							.frame(height: 160)
						SpreadAxis(histogram: histogram, stop: stop)
					}
				}
				.accessibilityElement()
				.accessibilityLabel("Share of solves")
				.accessibilityValue(spoken(histogram.stops[stop]))
				.accessibilityAdjustableAction { direction in
					move(to: direction == .increment ? stop + 1 : stop - 1)
				}
			}
		}
	}

	private func share(at stop: TimeHistogram.Stop) -> some View {
		HStack(alignment: .firstTextBaseline, spacing: 10) {
			Text(percent(stop))
				.numerals(52, relativeTo: .largeTitle)
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText(value: Double(stop.countUnder)))
			Text("under \(time(stop))")
				.font(.system(.body, weight: .semibold).monospacedDigit())
				.foregroundStyle(Palette.text)
			Spacer(minLength: 0)
			Text(CountText.solves(stop.countUnder))
				.font(.system(.subheadline, weight: .medium).monospacedDigit())
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.minimumScaleFactor(0.6)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
	}

	private func percent(_ stop: TimeHistogram.Stop) -> String {
		let percent = Double(stop.countUnder) / Double(max(histogram.total, 1)) * 100
		if stop.countUnder > 0, percent < 1 { return "<1%" }
		if stop.countUnder < histogram.total, percent > 99 { return "99%" }
		return "\(Int(percent.rounded()))%"
	}

	private func time(_ stop: TimeHistogram.Stop) -> String {
		TimeFormat.string(stop.time, decimals: TimeScale.decimals(for: histogram.stopStep))
	}

	private func spoken(_ stop: TimeHistogram.Stop) -> String {
		"\(percent(stop)) under \(time(stop)), \(CountText.solves(stop.countUnder))"
	}

	private func move(to index: Int) {
		let index = min(max(index, 0), histogram.stops.count - 1)
		if index == stop { return }
		Haptics.shared.select()
		withAnimation(Motion.press) { chosenTime = histogram.stops[index].time }
	}
}
