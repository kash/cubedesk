import CoreGraphics

extension ScrambleDrawing {
	init(polygons: [Polygon], lines: [Line] = [], gap: CGFloat, cornerRadius: CGFloat) {
		let points = polygons.flatMap(\.points) + lines.flatMap { [$0.start, $0.end] }
		let xs = points.map(\.x)
		let ys = points.map(\.y)
		let minX = xs.min() ?? 0
		let minY = ys.min() ?? 0
		let width = (xs.max() ?? 0) - minX
		let height = (ys.max() ?? 0) - minY
		let padding = max(width, height) * 0.02

		func shift(_ point: CGPoint) -> CGPoint {
			CGPoint(x: point.x - minX + padding, y: point.y - minY + padding)
		}

		size = CGSize(width: width + padding * 2, height: height + padding * 2)
		self.polygons = polygons.map { polygon in
			let points = Self.inset(polygon.points, by: gap / 2 + cornerRadius)
			return Polygon(points: points.map(shift), color: polygon.color)
		}
		self.lines = lines.map { Line(start: shift($0.start), end: shift($0.end)) }
		self.cornerRadius = cornerRadius
	}

	private static func inset(_ points: [CGPoint], by distance: CGFloat) -> [CGPoint] {
		let ends = points.dropFirst() + points.prefix(1)
		let area = zip(points, ends).reduce(0) { $0 + $1.0.x * $1.1.y - $1.1.x * $1.0.y }
		let side: CGFloat = area > 0 ? 1 : -1
		let edges = zip(points, ends).map { start, end in
			let direction = CGVector(dx: end.x - start.x, dy: end.y - start.y)
			let scale = side * distance / hypot(direction.dx, direction.dy)
			let point = CGPoint(x: start.x - direction.dy * scale, y: start.y + direction.dx * scale)
			return (point: point, direction: direction)
		}
		let previousEdges = edges.suffix(1) + edges.dropLast()

		return zip(previousEdges, edges).map { previous, edge in
			let cross = previous.direction.dx * edge.direction.dy - previous.direction.dy * edge.direction.dx
			if abs(cross) < 1e-9 {
				return edge.point
			}
			let offset = CGVector(dx: edge.point.x - previous.point.x, dy: edge.point.y - previous.point.y)
			let distance = (offset.dx * edge.direction.dy - offset.dy * edge.direction.dx) / cross
			return CGPoint(
				x: previous.point.x + previous.direction.dx * distance,
				y: previous.point.y + previous.direction.dy * distance
			)
		}
	}
}
