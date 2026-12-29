struct Square1Turn: Sendable {
	static let zero = Self(top: 0, bottom: 0)
	let top: Int
	let bottom: Int

	var inverse: String {
		func reverse(_ amount: Int) -> Int {
			let turn = (12 - amount % 12) % 12
			return turn > 6 ? turn - 12 : turn
		}
		let a = reverse(top)
		let b = reverse(bottom)
		return a == 0 && b == 0 ? "" : "(\(a),\(b))"
	}
}

enum Square1Scrambler {
	static func generate(using random: inout some RandomNumberGenerator) -> String {
		let graph = Square1Shapes.shared
		while true {
			let shape = graph.shapes[random.int(graph.shapes.count)]
			var state = Square1Position.random(shape: shape, using: &random)
			var route = graph.routes[state.shape]!
			if state.tooClose(slices: route.slices) { continue }

			var path: [Square1Turn] = []
			while let next = route.next {
				path.append(route.turn)
				state = state.sliced(route.turn)
				route = graph.routes[next]!
			}
			Square1Permutations.shared.solve(state, path: &path)
			var tokens: [String] = []
			for i in path.indices.reversed() {
				let turn = path[i].inverse
				if !turn.isEmpty { tokens.append(turn) }
				if i > 0 { tokens.append("/") }
			}
			return tokens.joined(separator: " ")
		}
	}
}
