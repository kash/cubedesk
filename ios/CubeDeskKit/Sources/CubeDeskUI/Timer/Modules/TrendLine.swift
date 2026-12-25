import SwiftUI

struct TrendLine: View {
	let times: [Double]
	let low: Double
	let high: Double

	var body: some View {
		Canvas { context, size in
			let points = points(in: size)
			guard let first = points.first, let last = points.last else { return }
			var line = Path()
			line.move(to: first)
			for (previous, point) in zip(points, points.dropFirst()) {
				let middle = (previous.x + point.x) / 2
				line.addCurve(
					to: point, control1: CGPoint(x: middle, y: previous.y), control2: CGPoint(x: middle, y: point.y)
				)
			}
			var area = line
			area.addLine(to: CGPoint(x: last.x, y: size.height))
			area.addLine(to: CGPoint(x: first.x, y: size.height))
			area.closeSubpath()
			let fade = Gradient(colors: [Palette.white.opacity(0.16), Palette.white.opacity(0)])
			context.fill(
				area, with: .linearGradient(fade, startPoint: .zero, endPoint: CGPoint(x: 0, y: size.height))
			)
			context.stroke(
				line, with: .color(Palette.text), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)
			)
			let dot = CGRect(x: last.x - 4, y: last.y - 4, width: 8, height: 8)
			context.fill(Path(ellipseIn: dot), with: .color(Palette.white))
		}
	}

	private func points(in size: CGSize) -> [CGPoint] {
		let inset: CGFloat = 5
		let range = max(high - low, 0.001)
		let step = (size.width - inset * 2) / CGFloat(max(times.count - 1, 1))
		return times.enumerated().map { index, time in
			let height = (size.height - inset * 2) * CGFloat((high - time) / range)
			return CGPoint(x: inset + CGFloat(index) * step, y: inset + height)
		}
	}
}
