import CoreGraphics

enum FtoDrawing {
	private static let faceGap = 0.06
	private static let halfGap = 0.3
	private static let layerThreshold = 6.0.squareRoot() / 9

	private static let puzzle: StickerPuzzle = {
		let square = [CGPoint(x: -1, y: -1), CGPoint(x: 1, y: -1), CGPoint(x: 1, y: 1), CGPoint(x: -1, y: 1)]
		let front: [(String, StickerColor)] = [("U", .white), ("R", .red), ("F", .green), ("L", .purple)]
		let back: [(String, StickerColor)] = [("B", .blue), ("BL", .orange), ("D", .yellow), ("BR", .gray)]
		var stickers: [Sticker] = []
		var axes: [String: SIMD3<Double>] = [:]

		for (half, faces) in [front, back].enumerated() {
			let isFront = half == 0
			let direction = isFront ? 1.0 : -1.0
			let ring = square.map { SIMD3<Double>(direction * $0.x, -$0.y, 0) }
			let apex = SIMD3<Double>(0, 0, direction * 2.0.squareRoot())
			let shift = isFront ? 0 : 2 + halfGap

			for (index, (name, color)) in faces.enumerated() {
				let next = (index + 1) % square.count
				let a = square[index]
				let b = square[next]
				let offset = CGPoint(x: shift + (a.x + b.x) / 2 * faceGap, y: (a.y + b.y) / 2 * faceGap)
				let face = TriangleFace(
					color: color, corners: [a, b, .zero], vertices: [ring[index], ring[next], apex], isFront: isFront
				)
				stickers += face.stickers(offset: offset)
				axes[name] = face.vertices.reduce(.zero, +)
			}
		}

		let turns = axes.mapValues {
			StickerTurns(stickers: stickers, axis: $0, threshold: layerThreshold, order: 3)
		}
		return StickerPuzzle(stickers: stickers, turns: turns)
	}()

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		puzzle.drawing(scramble: scramble, frontOnly: frontOnly, gap: 0.05, cornerRadius: 0.018)
	}
}
