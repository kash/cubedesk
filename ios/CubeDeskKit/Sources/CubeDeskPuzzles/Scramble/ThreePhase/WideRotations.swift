struct WideRotations: Sendable {
	static let shared = WideRotations()
	static let count = 48

	let sources: LookupTable<UInt8>
	let destinations: LookupTable<UInt8>
	let products: LookupTable<UInt8>
	let inverses: LookupTable<UInt8>
	let moves: LookupTable<UInt8>

	private init() {
		let turns = WideMoves.shared.centerSources
		func compose(_ first: [Int], move: Int) -> [Int] {
			(0..<24).map { first[turns[move * 24 + $0]] }
		}
		var mirror = Array(0..<24)
		for (a, b) in [
			(0, 1), (3, 2), (8, 9), (11, 10), (4, 5), (7, 6),
			(12, 13), (15, 14), (16, 21), (19, 22), (17, 20), (18, 23),
		] {
			mirror.swapAt(a, b)
		}

		var rotations: [[Int]] = []
		var current = Array(0..<24)
		for index in 0..<Self.count {
			rotations.append(current)
			current = [19, 28].reduce(current) { compose($0, move: $1) }
			if index % 2 == 1 {
				current = [21, 32].reduce(current) { compose($0, move: $1) }
			}
			if index % 8 == 7 {
				current = mirror.map { current[$0] }
			}
			if index % 16 == 15 {
				current = [18, 29, 24, 35].reduce(current) { compose($0, move: $1) }
			}
		}

		sources = LookupTable(count: Self.count * 24)
		destinations = LookupTable(count: Self.count * 24)
		products = LookupTable(count: Self.count * Self.count)
		inverses = LookupTable(count: Self.count)
		moves = LookupTable(count: Self.count * WideMoves.count)

		var rotationIndices: [[Int]: Int] = [:]
		for (index, rotation) in rotations.enumerated() {
			rotationIndices[rotation] = index
			for position in 0..<24 {
				sources[index * 24 + position] = rotation[position]
				destinations[index * 24 + rotation[position]] = position
			}
		}
		for a in 0..<Self.count {
			for b in 0..<Self.count {
				let product = rotationIndices[rotations[b].map { rotations[a][$0] }] ?? 0
				products[a * Self.count + b] = product
				if product == 0 {
					inverses[a] = b
				}
			}
		}

		var moveIndices: [[Int]: Int] = [:]
		for move in 0..<WideMoves.count {
			moveIndices[compose(Array(0..<24), move: move)] = move
		}
		for rotation in 0..<Self.count {
			let inverse = rotations[inverses[rotation]]
			for move in 0..<WideMoves.count {
				let turned = compose(inverse, move: move)
				moves[rotation * WideMoves.count + move] =
					moveIndices[rotations[rotation].map { turned[$0] }] ?? 0
			}
		}
	}

	@inline(__always)
	func product(_ a: Int, _ b: Int) -> Int {
		products[a * Self.count + b]
	}

	@inline(__always)
	func move(_ move: Int, rotatedBy rotation: Int) -> Int {
		moves[rotation * WideMoves.count + move]
	}
}
