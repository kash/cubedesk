enum BigCubeScrambler {
	private struct Move {
		let layer: Int
		let axis: Int
		let name: String
	}

	private static let faces = ["R", "U", "F", "L", "D", "B"]
	private static let moveCounts = [5: 60, 6: 80, 7: 100]

	static func generate(size: Int, using random: inout some RandomNumberGenerator) -> String {
		let moves = moves(size: size)
		var scramble: [Move] = []

		while scramble.count < moveCounts[size, default: 0] {
			let lastAxis = scramble.last?.axis
			let blocked = scramble.reversed().prefix { $0.axis == lastAxis }.map(\.layer)
			let candidates = moves.filter { !blocked.contains($0.layer) }
			scramble.append(candidates[random.int(candidates.count)])
		}
		return scramble.map(\.name).joined(separator: " ")
	}

	private static func moves(size: Int) -> [Move] {
		(0..<(size / 2)).flatMap { slice in
			let isMiddleLayer = size == 2 * (slice + 1)
			let prefix = slice > 1 ? String(slice + 1) : ""
			let wide = slice > 0 ? "w" : ""
			return faces.indices.prefix(isMiddleLayer ? 3 : 6).flatMap { face in
				["", "2", "'"].map { direction in
					Move(
						layer: slice * faces.count + face,
						axis: face % 3,
						name: prefix + faces[face] + wide + direction
					)
				}
			}
		}
	}
}
