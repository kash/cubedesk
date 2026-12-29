import Accessibility
import CubeDeskCore
import SwiftUI

struct TrendDescriptor: AXChartDescriptorRepresentable {
	private static let maximumPoints = 80

	let data: TrendData

	func makeChartDescriptor() -> AXChartDescriptor {
		let first = Double(data.moments.first?.solveNumber ?? 0)
		let last = Double(data.moments.last?.solveNumber ?? 1)
		return AXChartDescriptor(
			title: "Solve times, \(data.range.title.lowercased())",
			summary: nil,
			xAxis: AXNumericDataAxisDescriptor(title: "Solve", range: first...max(first + 1, last), gridlinePositions: []) {
				"Solve \(CountText.number(Int($0)))"
			},
			yAxis: AXNumericDataAxisDescriptor(title: "Time", range: data.timeRange, gridlinePositions: []) {
				TimeFormat.string($0)
			},
			series: data.series.map(descriptor)
		)
	}

	func updateChartDescriptor(_ descriptor: AXChartDescriptor) {
		let updated = makeChartDescriptor()
		descriptor.title = updated.title
		descriptor.xAxis = updated.xAxis
		descriptor.yAxis = updated.yAxis
		descriptor.series = updated.series
	}

	private func descriptor(for series: StatSeries) -> AXDataSeriesDescriptor {
		let step = max(1, data.moments.count / Self.maximumPoints)
		let points = stride(from: 0, to: data.moments.count, by: step).compactMap { index -> AXDataPoint? in
			let moment = data.moments[index]
			guard let time = moment.times[series], data.timeRange.contains(time) else { return nil }
			return AXDataPoint(x: Double(moment.solveNumber), y: time)
		}
		return AXDataSeriesDescriptor(name: series.title, isContinuous: true, dataPoints: points)
	}
}
