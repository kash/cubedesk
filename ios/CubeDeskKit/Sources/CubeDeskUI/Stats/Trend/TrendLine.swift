import SwiftUI

struct TrendLine: View {
	let line: LineVector
	let scrubber: Scrubber
	let cursor: (Int) -> CGPoint?

	var body: some View {
		GeometryReader { geometry in
			let point = scrubber.index.flatMap(cursor)
			let x = (point?.x ?? 1) * geometry.size.width
			ZStack(alignment: .topLeading) {
				stroke.opacity(point == nil ? 0 : 0.35)
				stroke.mask(alignment: .leading) {
					Rectangle()
						.frame(width: point == nil ? geometry.size.width + 60 : x + 30)
						.offset(x: -30)
						.padding(.vertical, -20)
				}
				if let point {
					Rectangle()
						.fill(Palette.border)
						.frame(width: 1)
						.offset(x: x - 0.5)
					head.position(x: x, y: (1 - point.y) * geometry.size.height)
				} else {
					TrendLineShape(line: line, part: .head(diameter: 12)).fill(Palette.canvas)
					TrendLineShape(line: line, part: .head(diameter: 8)).fill(Palette.chart)
				}
			}
		}
		.allowsHitTesting(false)
	}

	private var stroke: some View {
		TrendLineShape(line: line, part: .line)
			.stroke(Palette.chart, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
	}

	private var head: some View {
		Circle()
			.fill(Palette.chart)
			.frame(width: 9, height: 9)
			.padding(2.5)
			.background(Palette.canvas, in: .circle)
	}
}
