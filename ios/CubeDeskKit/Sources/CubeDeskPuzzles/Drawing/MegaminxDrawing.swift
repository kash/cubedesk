import CoreGraphics
import simd

enum MegaminxDrawing {
	static let palette: [StickerColor: UInt32] = [
		.white: 0xffffff, .gray: 0x9aa0a8, .darkGreen: 0x00965a, .green: 0xabf542,
		.purple: 0xb14cff, .pink: 0xff83c6, .yellow: 0xffff49, .cream: 0xffdba0,
		.blue: 0x246bfd, .lightBlue: 0x60d5ff, .red: 0xff4343, .orange: 0xff9826,
	]

	private static let step = 2 * Double.pi / 5
	private static let fold = acos(1 / sqrt(5.0))
	private static let apothem = cos(step / 2)
	private static let distance = apothem / tan(fold / 2)
	private static let spacing = 2 * apothem + 0.09
	private static let offset = CGPoint(x: 2 * (spacing + 1) * sin(step) + 0.2, y: spacing * (1 - apothem))

	private static func folded(_ point: CGPoint, angle: Double?) -> SIMD3<Double> {
		let flat = SIMD3(point.x, -point.y, distance)
		guard let angle else { return flat }
		return simd_quatd(angle: fold, axis: [cos(angle), -sin(angle), 0]).act(flat)
	}

	private static func pieces(pole: Bool, opposite: Bool) -> [[CGPoint]] {
		let start = (pole ? 4 : 2) - (opposite ? 1 : 0)
		let outer = (0..<5).map { i in
			let angle = Double(start + (opposite ? -i : i)) * step + (pole ? 0 : .pi)
			return CGPoint(x: sin(angle), y: -cos(angle))
		}
		let inner = outer.map { CGPoint(x: $0.x / 2, y: $0.y / 2) }
		let cut = 0.25 / (1 - cos(step))
		func towards(_ a: CGPoint, _ b: CGPoint) -> CGPoint {
			CGPoint(x: a.x + cut * (b.x - a.x), y: a.y + cut * (b.y - a.y))
		}

		var pieces: [[CGPoint]] = []
		for i in 0..<5 {
			let next = (i + 1) % 5
			let left = towards(outer[i], outer[(i + 4) % 5])
			let right = towards(outer[i], outer[next])
			pieces.append([outer[i], right, inner[i], left])
			pieces.append([right, towards(outer[next], outer[i]), inner[next], inner[i]])
		}
		return pieces + [inner]
	}

	private static let puzzle: StickerPuzzle = {
		let faces: [(StickerColor, Int?)] = [
			(.white, nil), (.yellow, 2), (.blue, 3), (.red, 4), (.darkGreen, 0), (.purple, 1),
			(.gray, nil), (.cream, 2), (.pink, 1), (.green, 0), (.orange, 4), (.lightBlue, 3),
		]
		var stickers: [Sticker] = []
		for (index, face) in faces.enumerated() {
			let (color, side) = face
			let angle = side.map { Double($0) * step }
			let dx = angle.map { -spacing * sin($0) } ?? 0
			let dy = angle.map { spacing * cos($0) } ?? 0
			let opposite = index >= 6
			for piece in pieces(pole: side == nil, opposite: opposite) {
				let point = CGPoint(
					x: piece.reduce(0) { $0 + $1.x } / Double(piece.count),
					y: piece.reduce(0) { $0 + $1.y } / Double(piece.count)
				)
				let center = folded(point, angle: angle)
				let polygon = piece.map { point in
					let x = point.x + dx
					let y = point.y + dy
					return opposite ? CGPoint(x: offset.x + x, y: offset.y - y) : CGPoint(x: x, y: y)
				}
				stickers.append(Sticker(
					center: opposite ? -center : center, polygon: polygon, color: color, isFront: color == .darkGreen
				))
			}
		}

		let layer = distance * (1 + cos(fold)) / 2
		let up = SIMD3<Double>(0, 0, 1)
		let left = folded(.zero, angle: step)
		return StickerPuzzle(stickers: stickers, turns: [
			"U": StickerTurns(stickers: stickers, axis: up, threshold: layer, order: 5),
			"D": StickerTurns(stickers: stickers, axis: -up, threshold: -layer, order: 5),
			"R": StickerTurns(stickers: stickers, axis: -left, threshold: -layer, order: 5),
		])
	}()

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		puzzle.drawing(scramble: scramble, frontOnly: frontOnly, gap: 0.045, cornerRadius: 0.025) { token in
			switch token {
			case "U", "R+", "D+": 1
			case "U2", "R++", "D++": 2
			case "U2'", "R--", "D--": 3
			case "U'", "R-", "D-": 4
			default: nil
			}
		}
	}
}
