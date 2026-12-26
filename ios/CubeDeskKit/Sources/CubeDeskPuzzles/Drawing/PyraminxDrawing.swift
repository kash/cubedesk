import CoreGraphics

enum PyraminxDrawing {
	private struct Face {
		let color: StickerColor
		let corners: [CGPoint]
		let vertices: [SIMD3<Double>]
		var isFront = false
	}

	private static let height = 3.0.squareRoot() / 2
	private static let faceGap = 0.08

	private static let up = SIMD3<Double>(0, 1, 0)
	private static let left = SIMD3<Double>(-(2.0 / 3).squareRoot(), -1.0 / 3, 2.0.squareRoot() / 3)
	private static let right = SIMD3<Double>((2.0 / 3).squareRoot(), -1.0 / 3, 2.0.squareRoot() / 3)
	private static let back = SIMD3<Double>(0, -1.0 / 3, -2 * 2.0.squareRoot() / 3)

	private static let faces = [
		Face(
			color: .green,
			corners: [CGPoint(x: 1, y: 0), CGPoint(x: 0.5, y: height), CGPoint(x: 1.5, y: height)],
			vertices: [up, left, right],
			isFront: true
		),
		Face(
			color: .red,
			corners: [CGPoint(x: 0, y: 0), CGPoint(x: 1, y: 0), CGPoint(x: 0.5, y: height)],
			vertices: [back, up, left]
		),
		Face(
			color: .blue,
			corners: [CGPoint(x: 1, y: 0), CGPoint(x: 2, y: 0), CGPoint(x: 1.5, y: height)],
			vertices: [up, back, right]
		),
		Face(
			color: .yellow,
			corners: [CGPoint(x: 0.5, y: height), CGPoint(x: 1.5, y: height), CGPoint(x: 1, y: 2 * height)],
			vertices: [left, right, back]
		),
	]

	private static let puzzle: StickerPuzzle = {
		let stickers = faces.flatMap { Self.stickers(on: $0) }
		var turns: [Character: StickerTurns] = [:]
		for (name, axis) in [("U", up), ("L", left), ("R", right), ("B", back)] {
			turns[Character(name)] = StickerTurns(stickers: stickers, axis: axis, threshold: 1.0 / 9, order: 3)
			turns[Character(name.lowercased())] =
				StickerTurns(stickers: stickers, axis: axis, threshold: 5.0 / 9, order: 3)
		}
		return StickerPuzzle(stickers: stickers, turns: turns)
	}()

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		puzzle.drawing(scramble: scramble, frontOnly: frontOnly, gap: 0.035, cornerRadius: 0.012)
	}

	private static func stickers(on face: Face) -> [Sticker] {
		let offset = offset(of: face)
		return triangles.map { triangle in
			let polygon = triangle.map { weights in
				zip(weights, face.corners).reduce(offset) { point, corner in
					CGPoint(x: point.x + corner.0 / 3 * corner.1.x, y: point.y + corner.0 / 3 * corner.1.y)
				}
			}
			let center = triangle.reduce(SIMD3<Double>.zero) { sum, weights in
				sum + zip(weights, face.vertices).reduce(.zero) { $0 + $1.0 / 9 * $1.1 }
			}
			return Sticker(center: center, polygon: polygon, color: face.color, isFront: face.isFront)
		}
	}

	private static func offset(of face: Face) -> CGPoint {
		if face.isFront {
			return .zero
		}
		let dx = face.corners.reduce(0) { $0 + $1.x } / 3 - 1
		let dy = face.corners.reduce(0) { $0 + $1.y } / 3 - 2 * height / 3
		let scale = faceGap / hypot(dx, dy)
		return CGPoint(x: dx * scale, y: dy * scale)
	}

	private static let triangles: [[[Double]]] = {
		var triangles: [[[Double]]] = []
		for a in 0..<3 {
			for b in 0..<(3 - a) {
				let (i, j, k) = (Double(a), Double(b), Double(2 - a - b))
				triangles.append([[i + 1, j, k], [i, j + 1, k], [i, j, k + 1]])
			}
		}
		for a in 0..<2 {
			for b in 0..<(2 - a) {
				let (i, j, k) = (Double(a), Double(b), Double(1 - a - b))
				triangles.append([[i, j + 1, k + 1], [i + 1, j, k + 1], [i + 1, j + 1, k]])
			}
		}
		return triangles
	}()
}
