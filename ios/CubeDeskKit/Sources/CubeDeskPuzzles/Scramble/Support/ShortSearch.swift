struct ShortSearch: Sendable {
	struct Orbit: Sendable {
		let order: Int
		let distance: [Int]
		let moves: [[Int]]

		init<State: Hashable>(solved: State, faces: Int, order: Int, turn: (State, Int) -> State) {
			var positions = [solved]
			var indices = [solved: 0]
			var distance = [0]
			var moves: [[Int]] = []
			while moves.count < positions.count {
				let index = moves.count
				var row: [Int] = []
				for face in 0..<faces {
					var state = positions[index]
					for _ in 1..<order {
						state = turn(state, face)
						if let known = indices[state] {
							row.append(known)
						} else {
							let next = positions.count
							indices[state] = next
							positions.append(state)
							distance.append(distance[index] + 1)
							row.append(next)
						}
					}
				}
				moves.append(row)
			}
			self.order = order
			self.moves = moves
			self.distance = distance
		}

		init(stickers: [String], turns: [(String) -> String]) {
			let sources = turns.map { turn in
				let moved = stickers.map(turn)
				return stickers.map { moved.firstIndex(of: $0)! }
			}
			self.init(solved: stickers.map { $0.utf8.first! }, faces: turns.count, order: 3) { state, face in
				sources[face].map { state[$0] }
			}
		}
	}

	private struct Choice {
		let move: Int
		let face: Int
		let token: String
		let cost: Int
	}

	let faces: [String]
	let first: Orbit
	let second: Orbit
	let minimum: Int

	static func rotate(_ piece: String, along cycles: String...) -> String {
		String(piece.map { letter in
			for cycle in cycles {
				if let index = cycle.firstIndex(of: letter) {
					let next = cycle.index(after: index)
					return cycle[next == cycle.endIndex ? cycle.startIndex : next]
				}
			}
			return letter
		})
	}

	func generate(
		using random: inout some RandomNumberGenerator,
		effort: (String, String) -> Int = { _, _ in 0 }
	) -> String {
		let length = 11
		let suffixes = first.order == 3 ? ["'", ""] : ["'", "2", ""]
		let order = random.permutation(first.moves[0].count)
		let choices = (faces + [""]).map { previous in
			order.compactMap { move -> Choice? in
				let face = move / suffixes.count
				let name = faces[face]
				guard name != previous else { return nil }
				let token = name + suffixes[move % suffixes.count]
				return Choice(move: move, face: face, token: token, cost: effort(name, previous))
			}
		}
		var path = Array(repeating: "", count: length)

		func search(_ a: Int, _ b: Int, left: Int, budget: Int, last: Int) -> Bool {
			if first.distance[a] > left || second.distance[b] > left { return false }
			if left == 0 { return true }
			for choice in choices[last] where choice.cost <= budget {
				let nextA = first.moves[a][choice.move]
				let nextB = second.moves[b][choice.move]
				if search(nextA, nextB, left: left - 1, budget: budget - choice.cost, last: choice.face) {
					path[left - 1] = choice.token
					return true
				}
			}
			return false
		}

		func tooClose(_ a: Int, _ b: Int) -> Bool {
			let lower = max(first.distance[a], second.distance[b])
			guard lower < minimum else { return false }
			return (lower..<minimum).contains { search(a, b, left: $0, budget: .max, last: faces.count) }
		}

		let maxCost = choices.joined().map(\.cost).max() ?? 0
		while true {
			let a = random.int(first.moves.count)
			let b = random.int(second.moves.count)
			if tooClose(a, b) { continue }
			for budget in 0...(length * maxCost) {
				if search(a, b, left: length, budget: budget, last: faces.count) {
					return path.joined(separator: " ")
				}
			}
		}
	}
}
