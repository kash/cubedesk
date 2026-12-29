struct Cube444Position {
	private static let corners = [
		[15, 16, 35], [12, 32, 67], [0, 64, 83], [3, 80, 19],
		[51, 47, 28], [48, 79, 44], [60, 95, 76], [63, 31, 92],
	]
	private static let nearSolved: Set<[Int]> = {
		var excluded = Set<[Int]>()
		for (up, ring) in Cube444Move.neighbors.enumerated() {
			for (i, front) in ring.enumerated() {
				let positive = [up, ring[(i + 3) % 4], front]
				let frame = positive + positive.map { ($0 + 3) % 6 }
				let solved = frame.flatMap { Array(repeating: $0, count: 16) }
				excluded.insert(solved)
				for move in Cube444Move.all {
					excluded.insert(move.stickers.map { solved[$0] })
				}
			}
		}
		return excluded
	}()

	let centers: [Int]
	let wings: [Int]
	let stickers: [Int]
	let cornerParity: Int
	let wingParity: Int

	init?(using random: inout some RandomNumberGenerator) {
		centers = random.permutation(24).map { $0 / 4 }
		wings = random.permutation(24)
		let corners = random.permutation(8)
		var colors = Array(repeating: 0, count: 96)
		for (i, slot) in Cube444Move.centerSlots.enumerated() {
			colors[slot] = centers[i]
		}
		for (i, wing) in Cube444Move.wingSlots.enumerated() {
			for j in 0..<2 {
				colors[wing[j]] = Cube444Move.wingSlots[wings[i]][j] / 16
			}
		}
		var twists = 0
		for (i, corner) in Self.corners.enumerated() {
			let twist = i < 7 ? random.int(3) : (3 - twists % 3) % 3
			twists += twist
			for j in 0..<3 {
				colors[corner[j]] = Self.corners[corners[i]][(j + twist) % 3] / 16
			}
		}
		if Self.nearSolved.contains(colors) { return nil }
		stickers = colors
		cornerParity = Combinatorics.parity(of: corners)
		wingParity = Combinatorics.parity(of: wings)
	}

	func finish(_ path: [Int]) -> String? {
		let reduced = Cube444Move.apply(path, to: stickers, part: \.stickers)
		let frame = (0..<6).map { reduced[16 * $0 + 5] }
		guard Set(frame).count == 6 else { return nil }
		var colors = CubeFace.allCases
		for face in CubeFace.allCases { colors[frame[face.rawValue]] = face }
		let faces = (0..<6).flatMap { face in
			[0, 1, 3, 4, 5, 7, 12, 13, 15].map { colors[reduced[16 * face + $0]] }
		}
		guard let cube = CubeState(faces: faces), let finish = Cube333Search.solve(Cube333Position(cube)) else {
			return nil
		}
		return Cube444Move.invert(path + finish, frame: frame)
	}
}
