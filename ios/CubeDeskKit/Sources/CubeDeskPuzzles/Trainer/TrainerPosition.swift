package struct TrainerPosition: Sendable {
	private let size: Int
	private let stickers: [StickerColor]
	private let centersSolved: Bool
	private static let sides: [StickerColor] = [.blue, .red, .green, .orange]
	private static let visible: [StickerColor] = [.green, .white, .red]

	package init?(size: Int, solution: String) {
		guard (2...7).contains(size), let setup = TrainerMoves.inverse(solution) else { return nil }
		var cube = CubeStickers(size: size)
		for move in setup.split(separator: " ") {
			guard cube.applyTrainerMove(move) else { return nil }
		}
		self.size = size
		if let mapping = Self.centerMap(cube) {
			centersSolved = true
			stickers = cube.colors.map { mapping[$0] ?? $0 }
		} else {
			centersSolved = false
			stickers = cube.colors
		}
	}

	private static func centerMap(_ cube: CubeStickers) -> [StickerColor: StickerColor]? {
		let size = cube.size
		guard size > 2 else { return nil }
		var mapping: [StickerColor: StickerColor] = [:]
		for (index, face) in CubeFaceLayout.all.enumerated() {
			let start = index * size * size
			let middle = cube.colors[start + size + 1]
			for row in 1..<(size - 1) {
				for column in 1..<(size - 1) where cube.colors[start + row * size + column] != middle {
					return nil
				}
			}
			mapping[middle] = face.color
		}
		return mapping.count == 6 ? mapping : nil
	}

	package static func colors(eventType: String, solution: String, threeD: Bool) -> [String] {
		guard let size = TrainerMoves.cubeSize(for: eventType),
			let position = TrainerPosition(size: size, solution: solution)
		else { return [] }
		return threeD ? position.isometric : position.lastLayer
	}

	package var lastLayer: [String] {
		let top = face(.white)
		let left = face(.orange)
		let right = face(.red)
		var layer = Array(face(.blue).prefix(size).reversed())
		for row in 0..<size {
			layer.append(left[row])
			layer.append(contentsOf: top[(row * size)..<((row + 1) * size)])
			layer.append(right[size - 1 - row])
		}
		layer.append(contentsOf: face(.green).prefix(size))
		return layer.map(\.trainerHex)
	}

	package var isometric: [String] {
		Self.visible.flatMap { face($0).map(\.trainerHex) }
	}

	package var permutation: [Int]? {
		guard centersSolved, (3...4).contains(size),
			face(.white).allSatisfy({ $0 == .white }),
			face(.yellow).allSatisfy({ $0 == .yellow })
		else { return nil }
		let sides = Self.sides
		let rows = sides.map { Array(face($0).prefix(size).reversed()) }
		var homes: [Int] = []
		for index in sides.indices {
			let row = rows[index]
			guard face(sides[index]).dropFirst(size).allSatisfy({ $0 == sides[index] }),
				let corner = sides.firstIndex(of: row[0]),
				rows[(index + 3) % 4].last == sides[(corner + 3) % 4],
				let edge = sides.firstIndex(of: row[1]), row[1] == row[size - 2]
			else { return nil }
			homes += [2 * corner, 2 * edge + 1]
		}
		guard Set(homes).count == 8 else { return nil }
		return (0..<4).map { turn in
			homes.map { ($0 + turn * 2) % 8 }
		}.min { complexity($0) < complexity($1) }
	}

	private func complexity(_ permutation: [Int]) -> (Int, Int) {
		var seen = Set<Int>()
		var longest = 0
		for start in permutation.indices where permutation[start] != start {
			let before = seen.count
			var index = start
			while seen.insert(index).inserted { index = permutation[index] }
			longest = max(longest, seen.count - before)
		}
		return (seen.count, longest)
	}

	package var lastTwoEdges: [String]? {
		guard size == 4, centersSolved else { return nil }
		var unpaired = Set<SIMD3<Int>>()
		for side in CubeFaceLayout.all {
			let cells = face(side.color)
			if cells[1] != cells[2] { unpaired.insert(side.normal &- side.down) }
			if cells[13] != cells[14] { unpaired.insert(side.normal &+ side.down) }
			if cells[4] != cells[8] { unpaired.insert(side.normal &- side.right) }
			if cells[7] != cells[11] { unpaired.insert(side.normal &+ side.right) }
		}
		guard unpaired.count == 2 else { return nil }
		let offset = [-1, 0, 0, 1]
		var result: [String] = []
		for color in Self.visible {
			guard let side = CubeFaceLayout.all.first(where: { $0.color == color }) else { return nil }
			for (index, sticker) in face(color).enumerated() {
				let row = offset[index / size]
				let column = offset[index % size]
				let key = side.normal &+ row &* side.down &+ column &* side.right
				let show = (row == 0 && column == 0) || unpaired.contains(key)
				result.append(show ? sticker.trainerHex : "#3F464F")
			}
		}
		return result
	}

	private func face(_ color: StickerColor) -> [StickerColor] {
		guard let index = CubeFaceLayout.all.firstIndex(where: { $0.color == color }) else { return [] }
		let start = index * size * size
		return Array(stickers[start..<(start + size * size)])
	}
}

private extension StickerColor {
	var trainerHex: String {
		switch self {
		case .white: "#FFFF49"
		case .yellow: "#FFFFFF"
		case .green: "#246BFD"
		case .blue: "#43FF43"
		case .orange: "#FF8A06"
		case .red: "#FF4343"
		default: "#3F464F"
		}
	}
}
