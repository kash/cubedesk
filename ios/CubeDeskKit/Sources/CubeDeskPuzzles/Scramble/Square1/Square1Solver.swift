// Ported from sq12phase by Shuang Chen (cs0x7f), as shipped in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
struct Square1Solver {
	private static let maximumLength = 31
	private static let maximumSquareLength = 17

	private let shapes = Square1ShapeTables.shared
	private let squares = Square1SquareTables.shared
	private var moves: [Int] = []
	private var states: [Square1State]
	private var validStates = 0

	static func solution(for state: Square1State) -> [Int]? {
		var solver = Square1Solver(state: state)
		let shape = state.shapeIndex
		let distance = solver.shapes.turnDistances[shape]
		for length in distance..<maximumLength
		where solver.solveShape(shape, distance: distance, remaining: length, lastTurn: nil) {
			return solver.moves
		}
		return nil
	}

	private init(state: Square1State) {
		states = [Square1State](repeating: state, count: Self.maximumLength + 1)
	}

	private mutating func solveShape(_ shape: Int, distance: Int, remaining: Int, lastTurn: Square1Turn?) -> Bool {
		if distance == 0 && remaining < 4 {
			return remaining == 0 && solveSquare()
		}

		if lastTurn != .twist {
			let next = shapes.twistMoves[shape]
			let nextDistance = shapes.turnDistances[next]
			if nextDistance < remaining, tryShape(next, nextDistance, remaining, move: 0, turn: .twist) {
				return true
			}
		}
		if lastTurn == nil || lastTurn == .twist {
			if turnShape(shape, remaining: remaining, turn: .top) {
				return true
			}
		}
		if lastTurn != .bottom {
			return turnShape(shape, remaining: remaining, turn: .bottom)
		}
		return false
	}

	private mutating func turnShape(_ shape: Int, remaining: Int, turn: Square1Turn) -> Bool {
		let table = turn == .top ? shapes.topMoves : shapes.bottomMoves
		let limit = turn == .top ? 12 : 6
		var next = shape
		var amount = 0
		while true {
			let entry = table[next]
			amount += entry & 0xf
			next = entry >> 4
			if amount >= limit {
				return false
			}
			let distance = shapes.turnDistances[next]
			if distance > remaining {
				return false
			}
			let move = turn == .top ? amount : -amount
			if distance < remaining, tryShape(next, distance, remaining, move: move, turn: turn) {
				return true
			}
		}
	}

	private mutating func tryShape(
		_ shape: Int,
		_ distance: Int,
		_ remaining: Int,
		move: Int,
		turn: Square1Turn
	) -> Bool {
		validStates = min(validStates, moves.count)
		moves.append(move)
		if solveShape(shape, distance: distance, remaining: remaining - 1, lastTurn: turn) {
			return true
		}
		moves.removeLast()
		return false
	}

	private mutating func solveSquare() -> Bool {
		for index in validStates..<max(validStates, moves.count) {
			states[index + 1] = states[index]
			states[index + 1].apply(moves[index])
		}
		validStates = moves.count

		let square = Square1Square(states[moves.count])
		let distance = max(edgeDistance(square), cornerDistance(square))
		let limit = min(Self.maximumLength - moves.count, Self.maximumSquareLength)
		for length in stride(from: distance, to: limit, by: 1)
		where solveSquare(square, remaining: length, lastTurn: nil) {
			return true
		}
		return false
	}

	private mutating func solveSquare(_ square: Square1Square, remaining: Int, lastTurn: Square1Turn?) -> Bool {
		if remaining == 0 {
			return true
		}

		if lastTurn != .twist && square.topStartsWithCorner == square.bottomStartsWithCorner {
			var next = square
			next.edges = squares.twistMoves[square.edges]
			next.corners = squares.twistMoves[square.corners]
			next.middle = 1 - square.middle
			if
				edgeDistance(next) < remaining,
				cornerDistance(next) < remaining,
				trySquare(next, remaining: remaining, move: 0, turn: .twist)
			{
				return true
			}
		}
		if lastTurn == nil || lastTurn == .twist {
			if turnSquare(square, remaining: remaining, turn: .top) {
				return true
			}
		}
		if lastTurn != .bottom {
			return turnSquare(square, remaining: remaining, turn: .bottom)
		}
		return false
	}

	private mutating func turnSquare(_ square: Square1Square, remaining: Int, turn: Square1Turn) -> Bool {
		let table = turn == .top ? squares.topMoves : squares.bottomMoves
		let side: WritableKeyPath<Square1Square, Bool> = turn == .top ? \.topStartsWithCorner : \.bottomStartsWithCorner
		let limit = turn == .bottom && remaining > 6 ? 6 : 12
		var next = square
		var amount = 0
		while true {
			next[keyPath: side].toggle()
			if next[keyPath: side] {
				next.edges = table[next.edges]
				amount += 1
			} else {
				next.corners = table[next.corners]
				amount += 2
			}
			if amount >= limit || edgeDistance(next) > remaining {
				return false
			}
			let move = turn == .top ? amount : -amount
			if
				edgeDistance(next) < remaining,
				cornerDistance(next) < remaining,
				trySquare(next, remaining: remaining, move: move, turn: turn)
			{
				return true
			}
		}
	}

	private mutating func trySquare(_ square: Square1Square, remaining: Int, move: Int, turn: Square1Turn) -> Bool {
		moves.append(move)
		if solveSquare(square, remaining: remaining - 1, lastTurn: turn) {
			return true
		}
		moves.removeLast()
		return false
	}

	@inline(__always)
	private func edgeDistance(_ square: Square1Square) -> Int {
		squares.edgeDistances[square.edges << 3 | square.alignmentKey]
	}

	@inline(__always)
	private func cornerDistance(_ square: Square1Square) -> Int {
		squares.cornerDistances[square.corners << 3 | square.alignmentKey]
	}
}
