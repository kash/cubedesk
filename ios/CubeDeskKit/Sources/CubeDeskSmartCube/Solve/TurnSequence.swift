import CubeDeskPuzzles

public enum TurnSequence {
	public static func simplify(_ turns: some Sequence<CubeTurn>) -> [CubeTurn] {
		var result: [CubeTurn] = []
		for turn in turns {
			guard let last = result.last, last.face == turn.face else {
				result.append(turn)
				continue
			}
			result.removeLast()
			if let amount = CubeTurn.Amount(rawValue: (last.amount.rawValue + turn.amount.rawValue) % 4) {
				result.append(CubeTurn(turn.face, amount))
			}
		}
		return result
	}

	static func undo(_ turns: [CubeTurn]) -> [CubeTurn] {
		turns.reversed().map(\.inverse)
	}
}
