import Charts
import SwiftUI

struct TrendCursor: View {
	let data: TrendData
	let hidden: Set<StatSeries>
	let scrubber: Scrubber
	let proxy: ChartProxy

	var body: some View {
		Canvas { context, size in
			guard
				let index = scrubber.index, data.moments.indices.contains(index),
				let x = proxy.position(forX: data.moments[index].solveNumber)
			else { return }
			context.fill(
				Path(CGRect(x: x - 0.5, y: 0, width: 1, height: size.height)), with: .color(Palette.secondaryText)
			)
			for series in StatSeries.allCases where !hidden.contains(series) {
				guard
					let time = data.moments[index].values[series], time > 0,
					let y = proxy.position(forY: min(time, data.timeRange.upperBound))
				else { continue }
				let dot = CGRect(x: x - 4.5, y: y - 4.5, width: 9, height: 9)
				context.fill(Path(ellipseIn: dot.insetBy(dx: -2, dy: -2)), with: .color(Palette.canvas))
				context.fill(Path(ellipseIn: dot), with: .color(series.color))
			}
		}
	}
}
