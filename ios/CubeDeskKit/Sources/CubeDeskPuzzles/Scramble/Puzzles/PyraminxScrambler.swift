enum PyraminxScrambler {
	private static let vertices = Array("ULRB")
	private static let search: ShortSearch = {
		let faces = ["BULR", "RBUL", "LUBR", "ULRB"]
		var centers: [String] = []
		var edges: [String] = []
		for face in faces {
			let sides = face.dropFirst()
			for vertex in sides {
				centers.append(String(face.prefix(1)) + String(vertex))
				edges.append(String(face.prefix(1)) + String(sides.filter { $0 != vertex }.sorted()))
			}
		}
		let turns = zip(vertices, ["LBR", "RBU", "UBL", "RUL"]).map { vertex, cycle in
			{ (piece: String) in
				guard piece.dropFirst().contains(vertex) else { return piece }
				let moved = ShortSearch.rotate(piece, along: cycle)
				return String(moved.prefix(1)) + String(moved.dropFirst().sorted())
			}
		}
		return ShortSearch(
			faces: vertices.map(String.init),
			first: .init(stickers: centers, turns: turns),
			second: .init(stickers: edges, turns: turns),
			minimum: 6
		)
	}()

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		var scramble = search.generate(using: &random)
		for vertex in vertices {
			let amount = random.int(3)
			if amount > 0 {
				scramble += " " + vertex.lowercased() + (amount == 2 ? "'" : "")
			}
		}
		return scramble
	}
}
