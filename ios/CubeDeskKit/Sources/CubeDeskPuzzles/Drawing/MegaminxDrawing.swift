import CoreGraphics

enum MegaminxDrawing {
	private struct Face {
		let color: StickerColor
		let center: CGPoint
		let pointsUp: Bool
		let firstSticker: Int
	}

	private static let frontFace = 4
	private static let faceScale = 0.96

	private static let faces: [Face] = {
		let side = 2 * sin(0.3 * Double.pi)
		let step = CGVector(dx: side * cos(0.1 * .pi), dy: side * sin(0.1 * .pi))
		let steep = CGVector(dx: side * cos(0.3 * .pi), dy: side * sin(0.3 * .pi))
		let spacing = cos(0.1 * .pi) + step.dx + step.dy * 0.6 + cos(0.2 * .pi) + cos(0.1 * .pi)
		let bottom = CGPoint(x: spacing, y: step.dy)

		func top(_ color: StickerColor, _ dx: Double, _ dy: Double) -> Face {
			Face(color: color, center: CGPoint(x: dx, y: dy), pointsUp: false, firstSticker: 2)
		}
		func lower(_ color: StickerColor, _ dx: Double, _ dy: Double) -> Face {
			Face(
				color: color,
				center: CGPoint(x: bottom.x + dx, y: bottom.y + dy),
				pointsUp: true,
				firstSticker: 4
			)
		}
		return [
			Face(color: .white, center: .zero, pointsUp: true, firstSticker: 0),
			top(.yellow, -steep.dx, -steep.dy),
			top(.blue, steep.dx, -steep.dy),
			top(.red, step.dx, step.dy),
			top(.darkGreen, 0, side),
			top(.purple, -step.dx, step.dy),
			Face(color: .gray, center: bottom, pointsUp: false, firstSticker: 4),
			lower(.cream, -steep.dx, steep.dy),
			lower(.pink, -step.dx, -step.dy),
			lower(.green, 0, -side),
			lower(.orange, step.dx, -step.dy),
			lower(.lightBlue, steep.dx, steep.dy),
		]
	}()

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		var stickers = MegaminxStickers()
		for token in scramble.split(whereSeparator: \.isWhitespace) {
			guard stickers.apply(token) else {
				return nil
			}
		}

		let polygons = faces.indices
			.filter { !frontOnly || $0 == frontFace }
			.flatMap { polygons(of: faces[$0], colors: stickers.faces[$0].map { faces[$0].color }) }
		return ScrambleDrawing(polygons: polygons, gap: 0.05, cornerRadius: 0.02)
	}

	private static func polygons(of face: Face, colors: [StickerColor]) -> [ScrambleDrawing.Polygon] {
		let corners = (0..<5).map { index in
			let angle = (1.3 + 0.4 * Double(index) - (face.pointsUp ? 0.2 : 0)) * .pi
			return CGPoint(
				x: face.center.x + cos(angle) * faceScale,
				y: face.center.y + sin(angle) * faceScale
			)
		}
		let near = (0..<5).map { mix(corners[$0], corners[($0 + 1) % 5], 0.4) }
		let far = (0..<5).map { mix(corners[$0], corners[($0 + 1) % 5], 0.6) }
		let inner = (0..<5).map { index in
			intersection(near[index], far[(index + 3) % 5], near[(index + 1) % 5], far[(index + 4) % 5])
		}

		func color(_ index: Int) -> StickerColor {
			colors[(index + face.firstSticker) % 10]
		}
		var polygons: [ScrambleDrawing.Polygon] = []
		for index in 0..<5 {
			let corner = [corners[index], near[index], inner[index], far[(index + 4) % 5]]
			let edge = [near[index], far[index], inner[(index + 1) % 5], inner[index]]
			polygons.append(ScrambleDrawing.Polygon(points: corner, color: color(2 * index)))
			polygons.append(ScrambleDrawing.Polygon(points: edge, color: color(2 * index + 1)))
		}
		polygons.append(ScrambleDrawing.Polygon(points: inner, color: colors[10]))
		return polygons
	}

	private static func mix(_ a: CGPoint, _ b: CGPoint, _ amount: Double) -> CGPoint {
		CGPoint(x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount)
	}

	private static func intersection(_ a: CGPoint, _ b: CGPoint, _ c: CGPoint, _ d: CGPoint) -> CGPoint {
		let first = CGVector(dx: b.x - a.x, dy: b.y - a.y)
		let second = CGVector(dx: d.x - c.x, dy: d.y - c.y)
		let cross = first.dx * second.dy - first.dy * second.dx
		let amount = ((c.x - a.x) * second.dy - (c.y - a.y) * second.dx) / cross
		return mix(a, b, amount)
	}
}
