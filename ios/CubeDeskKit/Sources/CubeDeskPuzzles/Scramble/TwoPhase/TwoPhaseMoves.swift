enum TwoPhaseMoves {
	static let count = 18
	static let phaseTwoCount = 10

	static let phaseTwoOrder = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16, 3, 5, 6, 8, 12, 14, 15, 17]

	static let cubies: [TwoPhaseCube] = {
		let quarterTurns = [
			TwoPhaseCube(cornerRank: 15120, twist: 0, edgeRank: 119_750_400, flip: 0),
			TwoPhaseCube(cornerRank: 21021, twist: 1494, edgeRank: 323_403_417, flip: 0),
			TwoPhaseCube(cornerRank: 8064, twist: 1236, edgeRank: 29_441_808, flip: 550),
			TwoPhaseCube(cornerRank: 9, twist: 0, edgeRank: 5880, flip: 0),
			TwoPhaseCube(cornerRank: 1230, twist: 412, edgeRank: 2_949_660, flip: 0),
			TwoPhaseCube(cornerRank: 224, twist: 137, edgeRank: 328_552, flip: 137),
		]
		return quarterTurns.flatMap { turn in
			let half = turn.turned(by: turn)
			return [turn, half, half.turned(by: turn)]
		}
	}()

	static let blockedAfterPhaseTwoMove: [Int] = {
		let masks = (0..<phaseTwoCount).map { previous in
			let previousFace = phaseTwoOrder[previous] / 3
			return (0..<phaseTwoCount).reduce(0) { mask, next in
				let nextFace = phaseTwoOrder[next] / 3
				let isRedundant = previousFace == nextFace
					|| previousFace % 3 == nextFace % 3 && previousFace >= nextFace
				return isRedundant ? mask | 1 << next : mask
			}
		}
		return masks + [0]
	}()
}
