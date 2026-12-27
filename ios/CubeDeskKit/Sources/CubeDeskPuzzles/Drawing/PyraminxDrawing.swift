import CoreGraphics

enum PyraminxDrawing {
	private static let height = 3.0.squareRoot() / 2
	private static let faceGap = 0.08

	private static let up = SIMD3<Double>(0, 1, 0)
	private static let left = SIMD3<Double>(-(2.0 / 3).squareRoot(), -1.0 / 3, 2.0.squareRoot() / 3)
	private static let right = SIMD3<Double>((2.0 / 3).squareRoot(), -1.0 / 3, 2.0.squareRoot() / 3)
	private static let back = SIMD3<Double>(0, -1.0 / 3, -2 * 2.0.squareRoot() / 3)

	private static let faces = [
		TriangleFace(
			color: .green,
			corners: [CGPoint(x: 1, y: 0), CGPoint(x: 0.5, y: height), CGPoint(x: 1.5, y: height)],
			vertices: [up, left, right],
			isFront: true
		),
		TriangleFace(
			color: .red,
			corners: [CGPoint(x: 0, y: 0), CGPoint(x: 1, y: 0), CGPoint(x: 0.5, y: height)],
			vertices: [back, up, left]
		),
		TriangleFace(
			color: .blue,
			corners: [CGPoint(x: 1, y: 0), CGPoint(x: 2, y: 0), CGPoint(x: 1.5, y: height)],
			vertices: [up, back, right]
		),
		TriangleFace(
			color: .yellow,
			corners: [CGPoint(x: 0.5, y: height), CGPoint(x: 1.5, y: height), CGPoint(x: 1, y: 2 * height)],
			vertices: [left, right, back]
		),
	]

	private static let puzzle: StickerPuzzle = {
		let stickers = faces.flatMap { $0.stickers(offset: offset(of: $0)) }
		var turns: [String: StickerTurns] = [:]
		for (name, axis) in [("U", up), ("L", left), ("R", right), ("B", back)] {
			turns[name] = StickerTurns(stickers: stickers, axis: axis, threshold: 1.0 / 9, order: 3)
			turns[name.lowercased()] =
				StickerTurns(stickers: stickers, axis: axis, threshold: 5.0 / 9, order: 3)
		}
		return StickerPuzzle(stickers: stickers, turns: turns)
	}()

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		puzzle.drawing(scramble: scramble, frontOnly: frontOnly, gap: 0.035, cornerRadius: 0.012)
	}

	private static func offset(of face: TriangleFace) -> CGPoint {
		if face.isFront {
			return .zero
		}
		let dx = face.corners.reduce(0) { $0 + $1.x } / 3 - 1
		let dy = face.corners.reduce(0) { $0 + $1.y } / 3 - 2 * height / 3
		let scale = faceGap / hypot(dx, dy)
		return CGPoint(x: dx * scale, y: dy * scale)
	}
}
