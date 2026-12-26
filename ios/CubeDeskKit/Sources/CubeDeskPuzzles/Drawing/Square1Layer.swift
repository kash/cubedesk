import CoreGraphics

struct Square1Layer {
	enum Piece {
		case edge
		case cornerStart
		case cornerEnd
	}

	struct Slot {
		let face: StickerColor
		let side: StickerColor
		let piece: Piece
	}

	static let cornerRadius = 2.0.squareRoot()
	private static let edgeRadius = 1 / cos(Double.pi / 12)
	private static let faceScale = 0.7

	private(set) var slots: [Slot]
	private let startAngle: Double

	static let solvedTop = Square1Layer(
		face: .yellow,
		pieces: [.cornerStart, .cornerEnd, .edge],
		startAngle: 15,
		sides: [.orange, .green, .red, .blue]
	)
	static let solvedBottom = Square1Layer(
		face: .white,
		pieces: [.edge, .cornerStart, .cornerEnd],
		startAngle: -15,
		sides: [.red, .green, .orange, .blue]
	)

	private init(face: StickerColor, pieces: [Piece], startAngle: Double, sides: [StickerColor]) {
		self.startAngle = startAngle
		slots = (0..<12).map { index in
			let angle = startAngle + 15 + Double(index) * 30
			let side = sides[Int((angle / 90).rounded(.toNearestOrAwayFromZero)) % 4]
			return Slot(face: face, side: side, piece: pieces[index % 3])
		}
	}

	var canTwist: Bool {
		slots[0].piece != .cornerEnd && slots[6].piece != .cornerEnd
	}

	mutating func turn(by amount: Int) {
		let shift = (amount % 12 + 12) % 12
		slots = Array(slots.suffix(shift) + slots.dropLast(shift))
	}

	static func twist(_ top: inout Square1Layer, _ bottom: inout Square1Layer) {
		for index in 0..<6 {
			(top.slots[index], bottom.slots[index]) = (bottom.slots[index], top.slots[index])
		}
	}

	func polygons(center: CGPoint) -> [ScrambleDrawing.Polygon] {
		let first = slots.firstIndex { $0.piece != .cornerEnd } ?? 0
		return (0..<12).flatMap { step -> [ScrambleDrawing.Polygon] in
			let index = (first + step) % 12
			let slot = slots[index]
			let angle = startAngle + Double(index) * 30
			switch slot.piece {
			case .edge:
				let outer = [
					Self.point(from: center, angle: angle, radius: Self.edgeRadius),
					Self.point(from: center, angle: angle + 30, radius: Self.edgeRadius),
				]
				return Self.piece(center: center, outer: outer, face: slot.face, sides: [slot.side])
			case .cornerStart:
				let outer = [
					Self.point(from: center, angle: angle, radius: Self.edgeRadius),
					Self.point(from: center, angle: angle + 30, radius: Self.cornerRadius),
					Self.point(from: center, angle: angle + 60, radius: Self.edgeRadius),
				]
				let sides = [slot.side, slots[(index + 1) % 12].side]
				return Self.piece(center: center, outer: outer, face: slot.face, sides: sides)
			case .cornerEnd:
				return []
			}
		}
	}

	func twistLine(center: CGPoint) -> ScrambleDrawing.Line {
		ScrambleDrawing.Line(
			start: Self.point(from: center, angle: startAngle, radius: Self.cornerRadius + 0.1),
			end: Self.point(from: center, angle: startAngle + 180, radius: Self.cornerRadius + 0.1)
		)
	}

	private static func piece(
		center: CGPoint,
		outer: [CGPoint],
		face: StickerColor,
		sides: [StickerColor]
	) -> [ScrambleDrawing.Polygon] {
		let inner = outer.map { point in
			CGPoint(
				x: center.x + (point.x - center.x) * faceScale,
				y: center.y + (point.y - center.y) * faceScale
			)
		}
		let top = ScrambleDrawing.Polygon(points: [center] + inner, color: face)
		return [top] + sides.enumerated().map { index, side in
			ScrambleDrawing.Polygon(
				points: [inner[index], inner[index + 1], outer[index + 1], outer[index]],
				color: side
			)
		}
	}

	private static func point(from center: CGPoint, angle: Double, radius: Double) -> CGPoint {
		let radians = angle * .pi / 180
		return CGPoint(x: center.x + sin(radians) * radius, y: center.y - cos(radians) * radius)
	}
}
