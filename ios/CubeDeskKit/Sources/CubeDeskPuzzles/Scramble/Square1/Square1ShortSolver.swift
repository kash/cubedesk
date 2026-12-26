// Ported from sq12phase by Shuang Chen (cs0x7f), as shipped in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
struct Square1ShortSolver {
	private let shapes = Square1ShapeTables.shared

	static func canSolve(_ state: Square1State, within length: Int) -> Bool {
		let solver = Square1ShortSolver()
		let shape = state.shapeIndex
		let distance = solver.shapes.moveDistances[shape]
		return stride(from: distance, through: length, by: 1).contains {
			solver.search(state, shape: shape, remaining: $0 * 2, lastTurn: nil, turns: 0)
		}
	}

	private func search(
		_ state: Square1State,
		shape: Int,
		remaining: Int,
		lastTurn: Square1Turn?,
		turns: UInt32
	) -> Bool {
		guard isPreferred(turns) else {
			return false
		}
		if remaining < 2 {
			if state == .solved {
				return true
			}
			if remaining == 0 {
				return false
			}
		}

		if lastTurn != .twist {
			let next = shapes.twistMoves[shape]
			if shapes.moveDistances[next] < remaining / 2 {
				var twisted = state
				twisted.apply(0)
				let nextRemaining = (remaining / 2 - 1) * 2
				if search(twisted, shape: next, remaining: nextRemaining, lastTurn: .twist, turns: turns << 8) {
					return true
				}
			}
		}
		if lastTurn == nil || lastTurn == .twist {
			if searchTurns(state, shape: shape, remaining: remaining, turn: .top, turns: turns) {
				return true
			}
		}
		if lastTurn != .bottom {
			return searchTurns(state, shape: shape, remaining: remaining, turn: .bottom, turns: turns)
		}
		return false
	}

	private func searchTurns(
		_ state: Square1State,
		shape: Int,
		remaining: Int,
		turn: Square1Turn,
		turns: UInt32
	) -> Bool {
		let table = turn == .top ? shapes.topMoves : shapes.bottomMoves
		var next = shape
		var amount = 0
		while true {
			let entry = table[next]
			amount += entry & 0xf
			next = entry >> 4
			if amount >= 12 {
				return false
			}
			let cost = shapes.moveDistances[next] * 2
			if cost > remaining + 1 {
				return false
			}
			if cost <= remaining {
				var turned = state
				turned.apply(turn == .top ? amount : -amount)
				let recorded = turns | UInt32(turn == .top ? amount << 4 : amount)
				if search(turned, shape: next, remaining: remaining - 1, lastTurn: turn, turns: recorded) {
					return true
				}
			}
		}
	}

	private func isPreferred(_ turns: UInt32) -> Bool {
		let balance = Self.fullNibbles((turns ^ 0xffff_ffff) & 0xff_00ff)
			- Self.fullNibbles((turns ^ 0xff99_9999) & 0xff_00ff)
		return balance > 0 || balance == 0 && turns >> 20 & 0xf < 6
	}

	private static func fullNibbles(_ value: UInt32) -> Int {
		var value = value
		value &= value >> 1
		value &= value >> 2
		return (value & 0x1111_1111).nonzeroBitCount
	}
}
