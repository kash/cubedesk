import CoreGraphics

enum SkewbDrawing {
	private static let faceGap = 0.06
	private static let corners: [(Character, SIMD3<Double>)] = [
		("U", [-1, 1, -1]),
		("R", [1, -1, -1]),
		("L", [-1, -1, 1]),
		("B", [-1, -1, -1]),
	]
	private static let pieces = [
		[CGPoint(x: 0.5, y: 0), CGPoint(x: 1, y: 0.5), CGPoint(x: 0.5, y: 1), CGPoint(x: 0, y: 0.5)],
		[CGPoint(x: 0, y: 0), CGPoint(x: 0.5, y: 0), CGPoint(x: 0, y: 0.5)],
		[CGPoint(x: 1, y: 0), CGPoint(x: 1, y: 0.5), CGPoint(x: 0.5, y: 0)],
		[CGPoint(x: 1, y: 1), CGPoint(x: 0.5, y: 1), CGPoint(x: 1, y: 0.5)],
		[CGPoint(x: 0, y: 1), CGPoint(x: 0, y: 0.5), CGPoint(x: 0.5, y: 1)],
	]

	private static let puzzle: StickerPuzzle = {
		let stickers = CubeFaceLayout.all.flatMap { Self.stickers(on: $0) }
		var turns: [Character: StickerTurns] = [:]
		for (name, axis) in corners {
			turns[name] = StickerTurns(stickers: stickers, axis: axis, threshold: 0, order: 3)
		}
		return StickerPuzzle(stickers: stickers, turns: turns)
	}()

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		puzzle.drawing(scramble: scramble, frontOnly: frontOnly, gap: 0.045, cornerRadius: 0.02)
	}

	private static func stickers(on face: CubeFaceLayout) -> [Sticker] {
		pieces.map { piece in
			let x = piece.reduce(0) { $0 + $1.x } / Double(piece.count)
			let y = piece.reduce(0) { $0 + $1.y } / Double(piece.count)
			let center = SIMD3<Double>(face.normal)
				+ (2 * x - 1) * SIMD3<Double>(face.right)
				+ (2 * y - 1) * SIMD3<Double>(face.down)
			let polygon = piece.map { point in
				CGPoint(
					x: point.x + Double(face.column) * (1 + faceGap),
					y: point.y + Double(face.row) * (1 + faceGap)
				)
			}
			return Sticker(center: center, polygon: polygon, color: face.color, isFront: face.isFront)
		}
	}
}
