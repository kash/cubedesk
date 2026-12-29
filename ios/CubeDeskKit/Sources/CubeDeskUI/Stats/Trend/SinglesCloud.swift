import SwiftUI

struct SinglesCloud: View {
	let data: TrendData

	var body: some View {
		ZStack {
			if data.isSparse {
				SolveTrace(points: data.singles).stroke(Palette.white.opacity(0.18), lineWidth: 1)
			}
			SolveDots(points: data.singles, diameter: data.dotSize)
				.fill(Palette.white.opacity(data.isSparse ? 0.4 : 0.22))
			SolveDots(points: data.records, diameter: max(data.dotSize + 1.5, 5)).fill(Palette.best)
		}
	}
}

private struct SolveTrace: Shape {
	let points: [CGPoint]

	func path(in rect: CGRect) -> Path {
		Path { $0.addLines(points.map { CGPoint(x: $0.x * rect.width, y: (1 - $0.y) * rect.height) }) }
	}
}

private struct SolveDots: Shape {
	let points: [CGPoint]
	let diameter: CGFloat

	func path(in rect: CGRect) -> Path {
		Path { path in
			for point in points {
				path.addEllipse(in: CGRect(
					x: point.x * rect.width - diameter / 2, y: (1 - point.y) * rect.height - diameter / 2,
					width: diameter, height: diameter
				))
			}
		}
	}
}
