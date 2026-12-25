import Charts
import SwiftUI

struct SinglesCloud: View {
	let data: TrendData
	let proxy: ChartProxy

	var body: some View {
		let isDense = data.isDense
		Canvas { context, _ in
			let radius = isDense ? 1.3 : 2.2
			var dots = Path()
			for solve in data.singles {
				guard let point = proxy.position(for: (x: solve.solveNumber, y: solve.time)) else { continue }
				dots.addEllipse(in: CGRect(x: point.x - radius, y: point.y - radius, width: radius * 2, height: radius * 2))
			}
			context.fill(dots, with: .color(StatSeries.single.color.opacity(isDense ? 0.42 : 0.6)))
		}
	}
}
