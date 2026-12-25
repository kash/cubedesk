import Charts
import CubeDeskCore
import SwiftUI

struct TrendChart: View {
	let points: [TrendPoint]
	let decimals: Int
	@State private var selection: Int?

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			HStack(alignment: .firstTextBaseline) {
				Text("Solve times").font(.headline)
				Spacer()
				if let selected {
					Text(
						"\(TimeFormat.string(selected.time, decimals: decimals))"
							+ (selected.date.map { " · \(DateText.numeric($0))" } ?? "")
					)
					.font(.subheadline.monospacedDigit())
					.foregroundStyle(Palette.secondaryText)
				}
			}
			.lineLimit(1)
			.frame(minHeight: ControlHeight.compact)
			Chart {
				ForEach(points) { point in
					LineMark(x: .value("Solve", point.solveNumber), y: .value("Time", point.time))
						.lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
						.foregroundStyle(Palette.white)
						.interpolationMethod(.monotone)
				}
				if points.count == 1, let point = points.first {
					PointMark(x: .value("Solve", point.solveNumber), y: .value("Time", point.time))
						.foregroundStyle(Palette.white)
				}
				if let selected {
					RuleMark(x: .value("Solve", selected.solveNumber)).foregroundStyle(Palette.pressed)
					PointMark(x: .value("Solve", selected.solveNumber), y: .value("Time", selected.time))
						.foregroundStyle(Palette.white)
				}
			}
			.chartXSelection(value: $selection)
			.chartYScale(domain: .automatic(includesZero: false))
			.chartXScale(domain: domain)
			.chartXAxis {
				AxisMarks(values: .automatic(desiredCount: 4)) {
					AxisValueLabel().foregroundStyle(Palette.tertiaryText)
				}
			}
			.chartYAxis {
				AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) { value in
					AxisGridLine().foregroundStyle(Palette.line)
					AxisValueLabel {
						if let time = value.as(Double.self) {
							Text(TimeFormat.string(time, decimals: 0)).foregroundStyle(Palette.tertiaryText)
						}
					}
				}
			}
			.frame(height: 180)
			.dynamicTypeSize(...DynamicTypeSize.xxLarge)
			.accessibilityLabel("Solve times from oldest to newest")
		}
		.sensoryFeedback(.selection, trigger: selected?.id)
	}

	private var domain: ClosedRange<Int> {
		let first = points.first?.solveNumber ?? 0
		return first...max(first + 1, points.last?.solveNumber ?? 1)
	}

	private var selected: TrendPoint? {
		selection.flatMap { number in
			points.min { abs($0.solveNumber - number) < abs($1.solveNumber - number) }
		}
	}
}
