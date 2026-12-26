struct TwoPhaseOrientation {
	private static let faceMoves = [
		[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
		[6, 7, 8, 0, 1, 2, 3, 4, 5, 15, 16, 17, 9, 10, 11, 12, 13, 14],
		[3, 4, 5, 6, 7, 8, 0, 1, 2, 12, 13, 14, 15, 16, 17, 9, 10, 11],
		[2, 1, 0, 5, 4, 3, 8, 7, 6, 11, 10, 9, 14, 13, 12, 17, 16, 15],
		[8, 7, 6, 2, 1, 0, 5, 4, 3, 17, 16, 15, 11, 10, 9, 14, 13, 12],
		[5, 4, 3, 8, 7, 6, 2, 1, 0, 14, 13, 12, 17, 16, 15, 11, 10, 9],
	]
	private static let rotation = TwoPhaseCube(cornerRank: 2531, twist: 1373, edgeRank: 67_026_819, flip: 1367)
	private static let inverseRotation = TwoPhaseCube(cornerRank: 2089, twist: 1906, edgeRank: 322_752_913, flip: 2040)

	private let index: Int
	private let blockedAxis: Int?

	init(index: Int, blockedAxis: Int?) {
		self.index = index
		self.blockedAxis = blockedAxis.map { Self.faceMoves[(3 - index % 3) % 3][$0 * 3] / 3 }
	}

	static func states(for state: TwoPhaseCube) -> [TwoPhaseCube] {
		var current = state
		return (0..<6).map { index in
			let result = current
			current = inverseRotation.turned(by: current).turned(by: rotation)
			if index % 3 == 2 {
				current = current.inverted()
			}
			return result
		}
	}

	func blocksFirst(_ move: Int) -> Bool {
		index < 3 && blockedAxis == move / 3 % 3
	}

	func blocksLast(_ move: Int) -> Bool {
		index >= 3 && blockedAxis == move / 3 % 3
	}

	func translate(_ moves: [Int], isInverted: Bool) -> [Int] {
		let names = Self.faceMoves[isInverted ? (index + 3) % 6 : index]
		let translated = moves.map { names[$0] }
		return (index < 3) == isInverted ? translated.reversed() : translated
	}
}
