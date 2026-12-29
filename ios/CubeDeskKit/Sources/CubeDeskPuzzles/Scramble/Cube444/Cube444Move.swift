struct Cube444Move: Sendable {
	static let all = (0..<27).map(Self.init)
	static let split = all.filter { !$0.wide || $0.turns == 2 || $0.axis == 1 }
	static let pairing = split.filter { $0.turns == 2 || $0.axis != 1 }

	static let faces = Array("URFDLB")
	static let neighbors = ["BRFL", "UBDF", "URDL", "FRBL", "UFDB", "ULDR"].map { ring in
		ring.map { faces.firstIndex(of: $0)! }
	}
	static let pairs = ["UF", "UB", "DF", "DB", "UR", "UL", "DR", "DL", "RF", "RB", "LF", "LB"].map { pair in
		pair.map { faces.firstIndex(of: $0)! }
	}
	static let centerSlots = [0, 3, 2, 5, 1, 4].flatMap { face in [5, 6, 9, 10].map { face * 16 + $0 } }
	static let wingSlots: [[Int]] = (pairs + pairs.map { Array($0.reversed()) }).map { pair in
		let a = pair[0]
		let b = pair[1]
		return [
			a * 16 + [1, 7, 14, 8][neighbors[a].firstIndex(of: b)!],
			b * 16 + [2, 11, 13, 4][neighbors[b].firstIndex(of: a)!],
		]
	}

	let id: Int
	let stickers: [Int]
	let centers: [Int]
	let wings: [Int]
	var layer: Int { id / 3 }
	var face: Int { layer % 6 }
	var turns: Int { id % 3 + 1 }
	var wide: Bool { layer >= 6 }
	var axis: Int { face % 3 }
	var wingParity: Int { wide && turns != 2 ? 1 : 0 }
	var notation: String { String(Self.faces[face]) + (wide ? "w" : "") + ["", "2", "'"][turns - 1] }

	private init(_ id: Int) {
		self.id = id
		let sources = Self.sources(face: id / 3 % 6, turns: id % 3 + 1, width: id >= 18 ? 2 : 1)
		stickers = sources
		centers = Self.centerSlots.map { Self.centerSlots.firstIndex(of: sources[$0])! }
		wings = Self.wingSlots.map { slot in Self.wingSlots.firstIndex { $0[0] == sources[slot[0]] }! }
	}

	static func successors(_ allowed: [Self]) -> [[Int]] {
		all.map { last in
			allowed.filter { $0.axis != last.axis || $0.layer > last.layer }.map(\.id)
		} + [allowed.map(\.id)]
	}

	static func rotate(_ side: Int, face: Int, turns: Int) -> Int {
		let ring = neighbors[face]
		guard let i = ring.firstIndex(of: side) else { return side }
		return ring[(i + turns) % 4]
	}

	private static func sources(face: Int, turns: Int, width: Int) -> [Int] {
		var result = Array(0..<96)
		for i in result.indices {
			let side = i / 16
			let ring = neighbors[side]
			var distances = Array(repeating: 0, count: 6)
			distances[(side + 3) % 6] = 3
			distances[ring[0]] = i / 4 % 4
			distances[ring[2]] = 3 - distances[ring[0]]
			distances[ring[3]] = i % 4
			distances[ring[1]] = 3 - distances[ring[3]]
			guard distances[face] < width else { continue }
			let target = rotate(side, face: face, turns: turns)
			let row = distances[rotate(neighbors[target][0], face: face, turns: 4 - turns)]
			let column = distances[rotate(neighbors[target][3], face: face, turns: 4 - turns)]
			result[target * 16 + row * 4 + column] = i
		}
		return result
	}

	static func apply(_ path: [Int], to values: [Int], part: KeyPath<Self, [Int]>) -> [Int] {
		path.reduce(values) { state, move in all[move][keyPath: part].map { state[$0] } }
	}

	static func invert(_ solution: [Int], frame: [Int]) -> String {
		var frame = frame
		var result: [Self] = []
		for id in solution.reversed() {
			let move = all[id]
			var turns = 4 - move.turns
			var face = frame[move.face]
			if move.wide && face >= 3 {
				face -= 3
				frame = frame.map { rotate($0, face: face, turns: turns) }
			}
			let layer = face + (move.wide ? 6 : 0)
			for index in result.indices.reversed() {
				if result[index].axis != face % 3 { break }
				if result[index].layer == layer {
					turns = (result.remove(at: index).turns + turns) % 4
					break
				}
			}
			if turns > 0 { result.append(all[layer * 3 + turns - 1]) }
		}
		return result.map(\.notation).joined(separator: " ")
	}
}
