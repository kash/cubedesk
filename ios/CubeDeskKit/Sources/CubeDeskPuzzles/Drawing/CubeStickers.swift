struct CubeStickers {
	private static let axes: [Character: SIMD3<Int>] = [
		"U": [0, 1, 0],
		"D": [0, -1, 0],
		"L": [-1, 0, 0],
		"R": [1, 0, 0],
		"F": [0, 0, 1],
		"B": [0, 0, -1],
	]

	let size: Int
	private(set) var colors: [StickerColor]

	init(size: Int) {
		self.size = size
		colors = CubeFaceLayout.all.flatMap { Array(repeating: $0.color, count: size * size) }
	}

	mutating func apply(_ token: Substring) -> Bool {
		let digits = token.prefix(while: \.isNumber)
		var rest = token.dropFirst(digits.count)
		guard let name = rest.popFirst(), let axis = Self.axes[name] else {
			return false
		}
		let isWide = rest.first == "w"
		if isWide {
			rest.removeFirst()
		}
		let depth = isWide ? Int(digits) ?? 2 : 1
		guard (isWide || digits.isEmpty) && (1..<size).contains(depth) else {
			return false
		}

		switch rest {
		case "": turn(axis: axis, depth: depth)
		case "2", "2'": (0..<2).forEach { _ in turn(axis: axis, depth: depth) }
		case "'": (0..<3).forEach { _ in turn(axis: axis, depth: depth) }
		default: return false
		}
		return true
	}

	private mutating func turn(axis: SIMD3<Int>, depth: Int) {
		let previous = colors
		for (faceIndex, face) in CubeFaceLayout.all.enumerated() {
			for row in 0..<size {
				for column in 0..<size {
					let position = size &* face.normal
						&+ (2 * column - size + 1) &* face.right
						&+ (2 * row - size + 1) &* face.down
					let height = (position &* axis).wrappedSum()
					if height > size - 2 * depth {
						let turned = Self.cross(position, axis) &+ height &* axis
						colors[index(of: turned)] = previous[(faceIndex * size + row) * size + column]
					}
				}
			}
		}
	}

	private func index(of position: SIMD3<Int>) -> Int {
		for (faceIndex, face) in CubeFaceLayout.all.enumerated() where (position &* face.normal).wrappedSum() == size {
			let row = ((position &* face.down).wrappedSum() + size - 1) / 2
			let column = ((position &* face.right).wrappedSum() + size - 1) / 2
			return (faceIndex * size + row) * size + column
		}
		return 0
	}

	private static func cross(_ a: SIMD3<Int>, _ b: SIMD3<Int>) -> SIMD3<Int> {
		SIMD3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
	}
}
