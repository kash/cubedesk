import SwiftUI

struct Sparkline: View {
	let newestFirst: [Double]

	var body: some View {
		Canvas { context, size in
			guard newestFirst.count > 2, let low = newestFirst.min(), let high = newestFirst.max() else { return }
			let range = max(high - low, 0.01)
			let step = (size.width - 6) / CGFloat(newestFirst.count - 1)
			let points = newestFirst.reversed().enumerated().map { index, time in
				CGPoint(x: 3 + CGFloat(index) * step, y: 3 + (size.height - 6) * (1 - (time - low) / range))
			}
			var path = Path()
			path.addLines(points)
			context.stroke(
				path, with: .color(Palette.tertiaryText), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round)
			)
			if let last = points.last {
				let dot = CGRect(x: last.x - 2.5, y: last.y - 2.5, width: 5, height: 5)
				context.fill(Path(ellipseIn: dot), with: .color(Palette.white))
			}
		}
		.frame(width: 72, height: 30)
		.accessibilityHidden(true)
	}
}
