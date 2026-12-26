struct Square1State: Equatable, Sendable {
	private static let layerMask: UInt64 = 0xffff_ffff_ffff
	private static let halfMask: UInt64 = 0xff_ffff

	var top: UInt64 = 0x0112_3345_5677
	var bottom: UInt64 = 0x998b_badd_cffe
	var isMiddleFlipped = false

	static let solved = Square1State()

	mutating func apply(_ move: Int) {
		if move > 0 {
			top = Self.rotate(top, by: move)
		} else if move < 0 {
			bottom = Self.rotate(bottom, by: -move)
		} else {
			let topHalf = top & Self.halfMask
			top = top & ~Self.halfMask | bottom >> 24
			bottom = bottom & Self.halfMask | topHalf << 24
			isMiddleFlipped.toggle()
		}
	}

	func piece(at index: Int) -> Int {
		let layer = index < 12 ? top : bottom
		return Int(layer >> UInt64((11 - index % 12) * 4) & 0xf)
	}

	var shapeIndex: Int {
		let pieces = (0..<24).map(piece)
		let shape = pieces.reduce(0) { $0 << 1 | $1 & 1 }
		var order = [pieces[0]]
		for piece in pieces where piece != order.last {
			order.append(piece)
		}
		return Square1ShapeTables.shared.index(ofShape: shape) << 1 | Combinatorics.parity(of: order)
	}

	static func random(using random: inout some RandomNumberGenerator) -> Square1State {
		let shapes = Square1ShapeTables.shared.shapes
		let shape = shapes[random.int(shapes.count)]
		var corners = [15, 13, 11, 9, 7, 5, 3, 1]
		var edges = [14, 12, 10, 8, 6, 4, 2, 0]
		var pieces: [Int] = []
		while pieces.count < 24 {
			if shape >> pieces.count & 1 == 0 {
				pieces.append(edges.remove(at: random.int(edges.count)))
			} else {
				let corner = corners.remove(at: random.int(corners.count))
				pieces += [corner, corner]
			}
		}

		var state = Square1State()
		state.bottom = pack(pieces[0..<12])
		state.top = pack(pieces[12..<24])
		state.isMiddleFlipped = random.int(2) == 1
		return state
	}

	private static func pack(_ pieces: ArraySlice<Int>) -> UInt64 {
		pieces.reversed().reduce(0) { $0 << 4 | UInt64($1) }
	}

	private static func rotate(_ layer: UInt64, by amount: Int) -> UInt64 {
		let shift = UInt64(amount * 4)
		return (layer << shift | layer >> (48 - shift)) & layerMask
	}
}
