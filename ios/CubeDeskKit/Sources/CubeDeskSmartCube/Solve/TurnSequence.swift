import CubeDeskPuzzles

public enum TurnSequence {
	public static func simplify(_ turns: some Sequence<CubeTurn>) -> [CubeTurn] {
		var result: [CubeTurn] = []
		for turn in turns { append(turn, to: &result) }
		return result
	}

	static func append(_ turn: CubeTurn, to turns: inout [CubeTurn]) {
		guard let last = turns.last, last.face == turn.face else {
			turns.append(turn)
			return
		}
		turns.removeLast()
		if let amount = CubeTurn.Amount(rawValue: (last.amount.rawValue + turn.amount.rawValue) % 4) {
			turns.append(CubeTurn(turn.face, amount))
		}
	}

	static func undo(_ turns: [CubeTurn]) -> [CubeTurn] {
		turns.reversed().map(\.inverse)
	}
}
