struct Square1Shapes: Sendable {
	struct Route: Sendable {
		let slices: Int
		let turn: Square1Turn
		let next: Int?
	}

	private struct LayerTurn {
		let amount: Int
		let mask: Int
		let parity: Int
	}

	private static let half = (1 << 6) - 1
	private static let cuts = 1 | (1 << 6)
	private static let layer = (1 << 12) - 1
	static let shared = Self()

	let shapes: [Int]
	let routes: [Int: Route]

	private init() {
		var layers: [Int: [LayerTurn]] = [:]
		func turns(_ mask: Int) -> [LayerTurn] {
			if let cached = layers[mask] { return cached }
			var result: [LayerTurn] = []
			for amount in 0..<12 {
				let moved = mask >> (12 - amount)
				let rotated = ((mask << amount) & Self.layer) | moved
				guard rotated & Self.cuts == Self.cuts else { continue }
				let pieces = moved.nonzeroBitCount
				let odd = (pieces * (mask.nonzeroBitCount - pieces)) & 1
				result.append(LayerTurn(amount: amount, mask: rotated, parity: odd * Square1Position.parity))
			}
			layers[mask] = result
			return result
		}

		var routes: [Int: Route] = [:]
		var queue: [Int] = []
		func discover(_ shape: Int, from previous: Int?) {
			let lower = turns((shape >> 12) & Self.layer)
			let depth = previous.map { routes[$0]!.slices + 1 } ?? 0
			for a in turns(shape & Self.layer) {
				for b in lower {
					let parity = (shape & Square1Position.parity) ^ a.parity ^ b.parity
					let key = a.mask | (b.mask << 12) | parity
					if routes[key] != nil { continue }
					let turn = Square1Turn(top: -a.amount, bottom: -b.amount)
					routes[key] = Route(slices: depth, turn: turn, next: previous)
					queue.append(key)
				}
			}
		}

		discover(Square1Position.solved.shape, from: nil)
		var index = 0
		while index < queue.count {
			let shape = queue[index]
			discover(Self.slice(shape), from: shape)
			index += 1
		}
		self.routes = routes
		shapes = queue.filter { $0 & Square1Position.parity == 0 }
	}

	private static func slice(_ shape: Int) -> Int {
		let a = (shape & half).nonzeroBitCount
		let b = ((shape >> 6) & half).nonzeroBitCount
		let c = ((shape >> 12) & half).nonzeroBitCount
		let odd = (a * c + b * (a + c)) & 1
		let swap = (shape ^ (shape >> 12)) & half
		return shape ^ swap ^ (swap << 12) ^ (odd * Square1Position.parity)
	}
}
