struct Square1Shape {
	private(set) var top: Int
	private(set) var bottom: Int
	private(set) var parity: Int

	init(shape: Int, parity: Int) {
		top = shape >> 12
		bottom = shape & 0xfff
		self.parity = parity
	}

	var shape: Int {
		top << 12 | bottom
	}

	mutating func turnTop() -> Int {
		turn(\.top)
	}

	mutating func turnBottom() -> Int {
		turn(\.bottom)
	}

	mutating func twist() {
		let topHalf = top & 0x3f
		let bottomHalf = bottom >> 6
		parity ^= (topHalf.nonzeroBitCount & bottomHalf.nonzeroBitCount) >> 1 & 1
		top = top & 0xfc0 | bottomHalf
		bottom = bottom & 0x3f | topHalf << 6
	}

	private mutating func turn(_ side: WritableKeyPath<Square1Shape, Int>) -> Int {
		var layer = self[keyPath: side]
		var amount = 0
		var pieces = 0
		repeat {
			let width = layer & 0x800 == 0 ? 1 : 2
			layer = (layer << width | layer >> (12 - width)) & 0xfff
			amount += width
			pieces += 1
		} while (layer & 0x3f).nonzeroBitCount % 2 != 0

		self[keyPath: side] = layer
		if layer.nonzeroBitCount & 2 == 0 {
			parity ^= pieces & 1
		}
		return amount
	}
}
