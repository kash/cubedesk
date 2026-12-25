import Accessibility
import CubeDeskCore
import SwiftUI

struct TrendDescriptor: AXChartDescriptorRepresentable {
	private static let maximumPoints = 80

	let data: TrendData

	func makeChartDescriptor() -> AXChartDescriptor {
		let solves = data.solveRange
		let slowest = data.moments.flatMap(\.values.values).max() ?? data.timeRange.upperBound
		return AXChartDescriptor(
			title: "Solve times, \(data.range.title.lowercased())",
			summary: summary,
			xAxis: AXNumericDataAxisDescriptor(
				title: "Solve",
				range: Double(solves.lowerBound)...Double(solves.upperBound),
				gridlinePositions: []
			) { "Solve \(CountText.number(Int($0)))" },
			yAxis: AXNumericDataAxisDescriptor(
				title: "Time",
				range: data.timeRange.lowerBound...max(slowest, data.timeRange.upperBound),
				gridlinePositions: data.ticks
			) { TimeFormat.string($0) },
			series: StatSeries.allCases.compactMap(descriptor)
		)
	}

	func updateChartDescriptor(_ descriptor: AXChartDescriptor) {
		let updated = makeChartDescriptor()
		descriptor.title = updated.title
		descriptor.summary = updated.summary
		descriptor.xAxis = updated.xAxis
		descriptor.yAxis = updated.yAxis
		descriptor.series = updated.series
	}

	private func descriptor(for series: StatSeries) -> AXDataSeriesDescriptor? {
		let step = max(1, data.moments.count / Self.maximumPoints)
		let points = stride(from: 0, to: data.moments.count, by: step).compactMap { index -> AXDataPoint? in
			let moment = data.moments[index]
			guard let time = moment.values[series], time > 0 else { return nil }
			return AXDataPoint(x: Double(moment.solveNumber), y: time)
		}
		guard points.count > 1 else { return nil }
		return AXDataSeriesDescriptor(name: series.spokenName, isContinuous: series != .single, dataPoints: points)
	}

	var summary: String {
		let steady = [StatSeries.ao100, .ao12, .ao5].first { data.lines[$0] != nil }
		guard let steady, let line = data.lines[steady], let first = line.first, let last = line.last else {
			return "\(CountText.solves(data.solveCount))."
		}
		let change = "went from \(TimeFormat.string(first.time)) to \(TimeFormat.string(last.time))"
		return "\(CountText.solves(data.solveCount)). \(steady.spokenName) \(change)."
	}
}
