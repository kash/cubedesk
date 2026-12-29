import CoreGraphics

enum Square1Drawing {
	private enum Move {
		case turn(top: Int, bottom: Int)
		case twist
	}

	private static let viewGap = 0.35
	private static let gap = 0.06
	private static let cornerRadius = 0.025
	private static let middleHeight = 0.22
	private static let middleGap = 0.12

	static func make(scramble: String, frontOnly: Bool) -> ScrambleDrawing? {
		guard let moves = moves(in: scramble) else {
			return nil
		}

		var top = Square1Layer.solvedTop
		var bottom = Square1Layer.solvedBottom
		var isFlipped = false
		for move in moves {
			switch move {
			case .turn(let topAmount, let bottomAmount):
				top.turn(by: topAmount)
				bottom.turn(by: bottomAmount)
			case .twist:
				guard top.canTwist && bottom.canTwist else {
					return nil
				}
				Square1Layer.twist(&top, &bottom)
				isFlipped.toggle()
			}
		}

		if frontOnly {
			return ScrambleDrawing(polygons: top.polygons(center: .zero), gap: gap, cornerRadius: cornerRadius)
		}

		let bottomCenter = CGPoint(x: Square1Layer.cornerRadius * 2 + viewGap, y: 0)
		return ScrambleDrawing(
			polygons: top.polygons(center: .zero)
				+ bottom.polygons(center: bottomCenter)
				+ middle(isFlipped: isFlipped, centerX: bottomCenter.x / 2, width: bottomCenter.x + 0.6),
			lines: [top.twistLine(center: .zero), bottom.twistLine(center: bottomCenter)],
			gap: gap,
			cornerRadius: cornerRadius
		)
	}

	private static func moves(in scramble: String) -> [Move]? {
		var moves: [Move] = []
		let parts = scramble.filter { !$0.isWhitespace }.split(separator: "/", omittingEmptySubsequences: false)
		for (index, part) in parts.enumerated() {
			if index > 0 {
				moves.append(.twist)
			}
			if part.isEmpty {
				continue
			}
			let amounts = part.drop { $0 == "(" }.prefix { $0 != ")" }.split(separator: ",").map { Int($0) }
			guard amounts.count == 2, let top = amounts[0], let bottom = amounts[1] else {
				return nil
			}
			moves.append(.turn(top: top, bottom: bottom))
		}
		return moves
	}

	private static func middle(isFlipped: Bool, centerX: Double, width: Double) -> [ScrambleDrawing.Polygon] {
		let unit = (width - middleGap) / 12
		let top = Square1Layer.cornerRadius + 0.3
		let left: [(StickerColor, Double)] = [(.orange, 2), (.blue, 3), (.red, 1)]
		let right: [(StickerColor, Double)] = [(.red, 2), (.green, 3), (.orange, 1)]

		var x = centerX - width / 2
		var polygons: [ScrambleDrawing.Polygon] = []
		for half in [left, isFlipped ? right.reversed() : right] {
			for (color, size) in half {
				polygons.append(ScrambleDrawing.Polygon(
					points: [
						CGPoint(x: x, y: top),
						CGPoint(x: x + unit * size, y: top),
						CGPoint(x: x + unit * size, y: top + middleHeight),
						CGPoint(x: x, y: top + middleHeight),
					],
					color: color
				))
				x += unit * size
			}
			x += middleGap
		}
		return polygons
	}
}
