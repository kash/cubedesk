import Accessibility
import CubeDeskCore
import SwiftUI

struct BarsDescriptor: AXChartDescriptorRepresentable {
	let title: String
	let axisTitle: String
	let bars: [(label: String, count: Int)]

	func makeChartDescriptor() -> AXChartDescriptor {
		let highest = Double(max(bars.map(\.count).max() ?? 0, 1))
		return AXChartDescriptor(
			title: title,
			summary: nil,
			xAxis: AXCategoricalDataAxisDescriptor(title: axisTitle, categoryOrder: bars.map(\.label)),
			yAxis: AXNumericDataAxisDescriptor(title: "Solves", range: 0...highest, gridlinePositions: []) {
				CountText.solves(Int($0))
			},
			series: [
				AXDataSeriesDescriptor(
					name: title, isContinuous: false,
					dataPoints: bars.map { AXDataPoint(x: $0.label, y: Double($0.count)) }
				),
			]
		)
	}

	func updateChartDescriptor(_ descriptor: AXChartDescriptor) {
		let updated = makeChartDescriptor()
		descriptor.xAxis = updated.xAxis
		descriptor.yAxis = updated.yAxis
		descriptor.series = updated.series
	}
}
