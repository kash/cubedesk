struct Square1ShapeTables: Sendable {
	static let shared = Square1ShapeTables()
	private static let shapeCount = 3678
	private static let solvedShape = 0x06dbdb6
	private static let squareShapes = [solvedShape, 0x0db66db, 0x1db6db6, 0x16db6db]

	let shapes: LookupTable<Int32>
	let topMoves: LookupTable<Int32>
	let bottomMoves: LookupTable<Int32>
	let twistMoves: LookupTable<Int32>
	let turnDistances: LookupTable<Int8>
	let moveDistances: LookupTable<Int8>

	private init() {
		let shapes = LookupTable<Int32>(Self.allShapes())
		let stateCount = Self.shapeCount * 2
		let topMoves = LookupTable<Int32>(count: stateCount)
		let bottomMoves = LookupTable<Int32>(count: stateCount)
		let twistMoves = LookupTable<Int32>(count: stateCount)
		for state in 0..<stateCount {
			let start = Square1Shape(shape: shapes[state >> 1], parity: state & 1)
			var turned = start
			let topAmount = turned.turnTop()
			topMoves[state] = Self.index(of: turned, in: shapes) << 4 | topAmount
			turned = start
			let bottomAmount = turned.turnBottom()
			bottomMoves[state] = Self.index(of: turned, in: shapes) << 4 | bottomAmount
			turned = start
			turned.twist()
			twistMoves[state] = Self.index(of: turned, in: shapes)
		}

		self.shapes = shapes
		self.topMoves = topMoves
		self.bottomMoves = bottomMoves
		self.twistMoves = twistMoves

		let squares = Self.squareShapes.map {
			Self.index(of: Square1Shape(shape: $0 & 0xff_ffff, parity: $0 >> 24), in: shapes)
		}
		turnDistances = DistanceTable.build(stateCount: stateCount, sources: squares) { state, visit in
			visit(twistMoves[state])
			Self.visitTurns(of: state, in: topMoves, visit)
			Self.visitTurns(of: state, in: bottomMoves, visit)
		}
		moveDistances = DistanceTable.build(stateCount: stateCount, sources: [squares[0]]) { state, visit in
			visit(twistMoves[state])
			Self.visitTurns(of: state, in: topMoves) { turned in
				Self.visitTurns(of: turned, in: bottomMoves, visit)
			}
		}
	}

	func index(ofShape shape: Int) -> Int {
		Self.index(ofShape: shape, in: shapes)
	}

	private static func visitTurns(of state: Int, in moves: LookupTable<Int32>, _ visit: (Int) -> Void) {
		var state = state
		var amount = 0
		while amount < 12 {
			let entry = moves[state]
			amount += entry & 0xf
			state = entry >> 4
			visit(state)
		}
	}

	private static func index(of shape: Square1Shape, in shapes: LookupTable<Int32>) -> Int {
		index(ofShape: shape.shape, in: shapes) << 1 | shape.parity
	}

	private static func index(ofShape shape: Int, in shapes: LookupTable<Int32>) -> Int {
		var low = 0
		var high = shapes.count
		while low < high {
			let middle = (low + high) / 2
			if shapes[middle] < shape {
				low = middle + 1
			} else {
				high = middle
			}
		}
		return low
	}

	private static func allShapes() -> [Int] {
		let halves = [0x00, 0x03, 0x06, 0x0c, 0x0f, 0x18, 0x1b, 0x1e, 0x30, 0x33, 0x36, 0x3c, 0x3f]
		let layers = halves.flatMap { left in halves.map { left << 6 | $0 } }
		return layers.flatMap { top in
			layers.compactMap { bottom in
				let shape = top << 12 | bottom
				return shape.nonzeroBitCount == 16 ? shape : nil
			}
		}
	}
}
