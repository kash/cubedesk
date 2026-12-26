import SwiftUI

struct TrendLineShape: Shape {
	enum Part {
		case line, head(diameter: CGFloat)
	}

	var line: LineVector
	let part: Part

	var animatableData: LineVector {
		get { line }
		set { line = newValue }
	}

	func path(in rect: CGRect) -> Path {
		guard line.heights.count > 1 else { return Path() }
		switch part {
		case .line:
			var path = Path()
			path.addLines(line.heights.indices.map { point(at: $0, in: rect) })
			return path
		case .head(let diameter):
			let center = point(at: line.heights.count - 1, in: rect)
			return Path(ellipseIn: CGRect(
				x: center.x - diameter / 2, y: center.y - diameter / 2, width: diameter, height: diameter
			))
		}
	}

	private func point(at index: Int, in rect: CGRect) -> CGPoint {
		let x = line.start + (line.end - line.start) * Double(index) / Double(line.heights.count - 1)
		return CGPoint(x: rect.minX + rect.width * x, y: rect.maxY - rect.height * line.heights[index])
	}
}
