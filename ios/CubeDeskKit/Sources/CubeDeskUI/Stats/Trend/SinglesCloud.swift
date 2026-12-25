import SwiftUI

struct SinglesCloud: View {
	let data: TrendData

	var body: some View {
		Canvas { context, size in
			let place = { (point: CGPoint) in CGPoint(x: point.x * size.width, y: (1 - point.y) * size.height) }
			if data.isSparse {
				var trace = Path()
				trace.addLines(data.singles.map(place))
				context.stroke(
					trace, with: .color(Palette.white.opacity(0.26)), style: StrokeStyle(lineWidth: 1.5, lineJoin: .round)
				)
			}
			var dots = Path()
			for solve in data.singles { dots.addEllipse(in: circle(at: place(solve), diameter: data.dotSize)) }
			context.fill(dots, with: .color(Palette.white.opacity(data.isSparse ? 0.55 : 0.34)))
		}
		.padding(-4)
		.padding(4)
	}

	private func circle(at center: CGPoint, diameter: CGFloat) -> CGRect {
		CGRect(x: center.x - diameter / 2, y: center.y - diameter / 2, width: diameter, height: diameter)
	}
}

struct RecordMarks: View {
	let data: TrendData

	var body: some View {
		GeometryReader { geometry in
			let diameter = data.dotSize + 3
			Path { path in
				for record in data.records {
					path.addEllipse(in: CGRect(
						x: record.x * geometry.size.width - diameter / 2,
						y: (1 - record.y) * geometry.size.height - diameter / 2, width: diameter, height: diameter
					))
				}
			}
			.fill(Palette.best)
		}
		.allowsHitTesting(false)
	}
}
