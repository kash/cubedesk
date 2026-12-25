import Charts
import CubeDeskCore
import SwiftUI

struct DistributionSection: View {
	let eventID: String
	let histogram: TimeHistogram
	@State private var scrubber = Scrubber()

	var body: some View {
		StatsSection("Times") {
			VStack(alignment: .leading, spacing: Spacing.m) {
				DistributionCaption(histogram: histogram, scrubber: scrubber)
				SettledChart(id: eventID, value: histogram) { histogram in
					DistributionPlot(histogram: histogram, scrubber: scrubber)
				}
					.frame(height: 150)
					.accessibilityElement(children: .ignore)
					.accessibilityLabel("Solves by time")
					.accessibilityChartDescriptor(
						BarsDescriptor(
							title: "Solves by time",
							axisTitle: "Time",
							bars: histogram.buckets.map { ($0.label, $0.count) }
						)
					)
			}
		}
		.onChange(of: eventID) { scrubber.clear() }
		.onChange(of: histogram.buckets.count) { scrubber.clear() }
	}
}

private struct DistributionCaption: View {
	let histogram: TimeHistogram
	let scrubber: Scrubber

	private var isScrubbing: Bool { scrubber.index != nil }

	private var bucket: TimeBucket? {
		guard let index = scrubber.index, histogram.buckets.indices.contains(index) else { return histogram.largest }
		return histogram.buckets[index]
	}

	var body: some View {
		if let bucket {
			VStack(alignment: .leading, spacing: 2) {
				Text(isScrubbing ? bucket.label : "Most often \(bucket.label.prefix(1).lowercased() + bucket.label.dropFirst())")
					.font(.body.weight(.medium))
					.foregroundStyle(Palette.text)
				Text(detail(bucket))
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
			.monospacedDigit()
			.lineLimit(1)
			.minimumScaleFactor(0.6)
		.fixedSize(horizontal: false, vertical: true)
			.accessibilityElement(children: .combine)
		}
	}

	private func detail(_ bucket: TimeBucket) -> String {
		let solves = "\(CountText.solves(bucket.count)), \(percent(bucket.count))"
		if bucket.index == histogram.buckets.count - 1 || bucket.index == 0 { return solves }
		let limit = TimeFormat.string(bucket.high, decimals: TimeScale.decimals(for: bucket.high - bucket.low))
		return "\(solves). \(percent(histogram.countUnder(bucket.high))) under \(limit)"
	}

	private func percent(_ count: Int) -> String {
		(Double(count) / Double(max(histogram.total, 1))).formatted(.percent.precision(.fractionLength(0)))
	}
}

private struct DistributionPlot: View {
	let histogram: TimeHistogram
	let scrubber: Scrubber

	var body: some View {
		let highlighted = scrubber.index ?? histogram.largest?.index
		Chart(histogram.buckets) { bucket in
			RectangleMark(
				xStart: .value("From", Double(bucket.index) + 0.09),
				xEnd: .value("To", Double(bucket.index) + 0.91),
				yStart: .value("None", 0),
				yEnd: .value("Solves", bucket.count)
			)
			.cornerRadius(3)
			.foregroundStyle(
				StatSeries.single.color.opacity(bucket.index == highlighted ? 1 : 0.4)
			)
		}
		.chartXScale(domain: 0...Double(max(histogram.buckets.count, 1)))
		.chartYAxis(.hidden)
		.chartXAxis {
			AxisMarks(values: edges.map(Double.init)) { value in
				AxisValueLabel(anchor: .top) {
					if let edge = value.as(Double.self) {
						Text(label(at: Int(edge)))
							.font(.caption2.monospacedDigit())
							.foregroundStyle(Palette.tertiaryText)
					}
				}
			}
		}
		.chartOverlay { proxy in
			GeometryReader { geometry in
				if let anchor = proxy.plotFrame {
					let frame = geometry[anchor]
					Color.clear
						.frame(width: frame.width, height: geometry.size.height)
						.scrubs(scrubber) { location in
							let count = histogram.buckets.count
							guard count > 0, frame.width > 0 else { return nil }
							return min(max(Int(location.x / frame.width * Double(count)), 0), count - 1)
						}
						.offset(x: frame.minX)
				}
			}
		}
	}

	private var edges: [Int] {
		let count = histogram.buckets.count
		let stride = count > 12 ? 3 : count > 6 ? 2 : 1
		return (1..<max(count, 2)).filter { ($0 - 1).isMultiple(of: stride) }
	}

	private func label(at edge: Int) -> String {
		guard histogram.buckets.indices.contains(edge) else { return "" }
		let bucket = histogram.buckets[edge]
		return TimeFormat.string(bucket.low, decimals: TimeScale.decimals(for: bucket.high - bucket.low))
	}
}
