struct Cube333Position: Equatable, Sendable {
	struct Pieces: Equatable, Sendable {
		let order: [Int]
		let orientation: [Int]

		func inverse(base: Int) -> Self {
			var sources = order
			for (i, piece) in order.enumerated() { sources[piece] = i }
			return Self(order: sources, orientation: sources.map { (base - orientation[$0]) % base })
		}

		func rotated(slots: [[Int]]) -> Self {
			let labels = slots.map { $0.map { $0 / 9 } }
			let rotation = labels.map { faces -> (id: Int, offset: Int) in
				let moved = faces.map { $0 % 3 == 2 ? $0 - 2 : $0 + 1 }
				let id = labels.firstIndex { candidate in moved.allSatisfy { candidate.contains($0) } }!
				return (id, labels[id].firstIndex(of: moved[0])!)
			}
			let base = slots[0].count
			var pieces = order
			var turns = orientation
			for i in order.indices {
				let target = rotation[i]
				let piece = rotation[order[i]]
				pieces[target.id] = piece.id
				turns[target.id] = (orientation[i] + base + target.offset - piece.offset) % base
			}
			return Self(order: pieces, orientation: turns)
		}
	}

	let corners: Pieces
	let edges: Pieces

	init(corners: Pieces, edges: Pieces) {
		self.corners = corners
		self.edges = edges
	}

	init(_ cube: CubeState) {
		corners = Pieces(
			order: (0..<8).map { Int(cube.cornerPermutation[$0]) },
			orientation: (0..<8).map { Int(cube.cornerOrientation[$0]) }
		)
		edges = Pieces(
			order: (0..<12).map { Int(cube.edgePermutation[$0]) },
			orientation: (0..<12).map { Int(cube.edgeOrientation[$0]) }
		)
	}

	var inverse: Self {
		Self(corners: corners.inverse(base: 3), edges: edges.inverse(base: 2))
	}

	var rotated: Self {
		Self(
			corners: corners.rotated(slots: CubeState.cornerFacelets),
			edges: edges.rotated(slots: CubeState.edgeFacelets)
		)
	}

	static let turns = CubeFace.allCases.flatMap { face in CubeTurn.Amount.allCases.map { CubeTurn(face, $0) } }
	static let moves = turns.map { Self(CubeState.solved.applying([$0])) }
	static let solved = Self(CubeState.solved)

	static func random(using random: inout some RandomNumberGenerator) -> Self {
		let cp = random.permutation(8)
		var ep = random.permutation(12)
		while Combinatorics.parity(of: cp) != Combinatorics.parity(of: ep) {
			ep = random.permutation(12)
		}

		func oriented(_ order: [Int], base: Int) -> Pieces {
			var values = order.dropLast().map { _ in random.int(base) }
			values.append((base - values.reduce(0, +) % base) % base)
			return Pieces(order: order, orientation: values)
		}
		return Self(corners: oriented(cp, base: 3), edges: oriented(ep, base: 2))
	}
}
