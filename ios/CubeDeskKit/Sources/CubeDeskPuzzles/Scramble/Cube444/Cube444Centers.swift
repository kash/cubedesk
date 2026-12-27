private func mask(_ centers: [Int], where include: (Int) -> Bool) -> Int {
	var result = 0
	for (i, color) in centers.enumerated() where include(color) {
		result |= 1 << i
	}
	return result
}

struct OppositeCenters: Sendable {
	private let lower: [Int]
	private let upper: [Int]
	private let lowRank: [Int]
	private let highRank: [Int]
	private let distance: [UInt8]

	init() {
		let lower = Self.permutations(offset: 0)
		let upper = Self.permutations(offset: 12)
		let lowRank = (0..<4096).map { Self.rank($0, offset: 0) }
		let highRank = (0..<4096).map { Self.rank($0, offset: 12) }
		self.lower = lower
		self.upper = upper
		self.lowRank = lowRank
		self.highRank = highRank

		func index(_ bits: Int) -> Int { lowRank[bits & 4095] + highRank[bits >> 12] }
		var steps = [UInt8](repeating: .max, count: Self.choose(24, 8))
		var queue = [0xff0000]
		queue.reserveCapacity(steps.count)
		steps[index(queue[0])] = 0
		var head = 0
		while head < queue.count && queue.count < steps.count {
			let bits = queue[head]
			let depth = steps[index(bits)] + 1
			head += 1
			for id in Cube444Move.all.indices {
				let moved = lower[id * 4096 + (bits & 4095)] | upper[id * 4096 + (bits >> 12)]
				let key = index(moved)
				if steps[key] == .max {
					steps[key] = depth
					queue.append(moved)
				}
			}
		}
		distance = steps
	}

	static func axisMask(_ centers: [Int], axis: Int) -> Int {
		mask(centers) { $0 % 3 == axis }
	}

	func steps(_ bits: Int) -> Int {
		Int(distance[lowRank[bits & 4095] + highRank[bits >> 12]])
	}

	func turn(_ bits: Int, _ id: Int) -> Int {
		lower[id * 4096 + (bits & 4095)] | upper[id * 4096 + (bits >> 12)]
	}

	private static func choose(_ n: Int, _ k: Int) -> Int {
		var result = 1
		for i in 0..<k { result = result * (n - i) / (i + 1) }
		return result
	}

	private static func rank(_ mask: Int, offset: Int) -> Int {
		var bits = mask
		var count = offset == 0 ? bits.nonzeroBitCount : 8
		var result = 0
		while bits != 0 && count > 0 {
			let bit = Int.bitWidth - 1 - bits.leadingZeroBitCount
			result += choose(bit + offset, count)
			count -= 1
			bits ^= 1 << bit
		}
		return result
	}

	private static func permutations(offset: Int) -> [Int] {
		var table = Array(repeating: 0, count: 4096 * Cube444Move.all.count)
		for move in Cube444Move.all {
			let destinations = (0..<12).map { 1 << move.centers.firstIndex(of: offset + $0)! }
			let start = move.id * 4096
			for bits in 1..<4096 {
				let bit = bits.trailingZeroBitCount
				table[start + bits] = destinations[bit] | table[start + (bits & (bits - 1))]
			}
		}
		return table
	}
}

private struct CenterGroup: Sendable {
	let size: Int
	let index: [Int]
	private let transitions: [UInt16]

	init(offset: Int, count: Int, moves: [Cube444Move], mergeOpposites: Bool = false) {
		let full = (1 << count) - 1
		let limit = mergeOpposites ? (full + 1) / 2 : full + 1
		let positions = (0..<limit).filter { $0.nonzeroBitCount == count / 2 }
		var index = Array(repeating: 0, count: full + 1)
		for (i, bits) in positions.enumerated() {
			index[bits] = i
			if mergeOpposites { index[bits ^ full] = i }
		}
		let stride = Cube444Move.all.count
		var transitions = [UInt16](repeating: 0, count: positions.count * stride)
		for move in moves {
			let sources = move.centers[offset..<(offset + count)].map { $0 - offset }
			for (i, bits) in positions.enumerated() {
				var next = 0
				for bit in 0..<count { next |= ((bits >> sources[bit]) & 1) << bit }
				transitions[i * stride + move.id] = UInt16(index[next])
			}
		}
		size = positions.count
		self.index = index
		self.transitions = transitions
	}

	func turn(_ state: Int, _ id: Int) -> Int {
		Int(transitions[state * Cube444Move.all.count + id])
	}
}

struct SplitCenters: Sendable {
	private let sides = CenterGroup(offset: 16, count: 8, moves: Cube444Move.split, mergeOpposites: true)
	private let middle = CenterGroup(offset: 0, count: 16, moves: Cube444Move.split, mergeOpposites: true)
	private var width: Int { sides.size * 2 }
	private(set) var steps: [UInt8] = []

	init() {
		let reachable = MoveDistances.build(
			count: sides.size, goals: [sides.index[15]], moves: Cube444Move.pairing.map(\.id), turn: sides.turn
		)
		let goals = reachable.indices.filter { reachable[$0] != .max }.map { $0 * 2 }
		steps = MoveDistances.build(count: width * middle.size, goals: goals, moves: Cube444Move.split.map(\.id), turn: turn)
	}

	func state(_ centers: [Int], wingParity: Int) -> Int {
		let sideMask = mask(centers) { $0 < 3 } >> 16
		let other = OppositeCenters.axisMask(centers, axis: centers[0] % 3)
		return middle.index[other] * width + 2 * sides.index[sideMask] + wingParity
	}

	func turn(_ state: Int, _ id: Int) -> Int {
		let a = middle.turn(state / width, id)
		let b = sides.turn((state % width) >> 1, id)
		return a * width + b * 2 + ((state & 1) ^ Cube444Move.all[id].wingParity)
	}
}

struct FinishCenters: Sendable {
	private let up = CenterGroup(offset: 0, count: 8, moves: Cube444Move.pairing)
	private let front = CenterGroup(offset: 8, count: 8, moves: Cube444Move.pairing)
	private let right = CenterGroup(offset: 16, count: 8, moves: Cube444Move.pairing)
	private var width: Int { up.size }
	private(set) var steps: [UInt8] = []

	init() {
		let goals = [combine(15, 15, 15, 0), combine(15, 240, 240, 0), combine(240, 15, 240, 0), combine(240, 240, 15, 0)]
		steps = MoveDistances.build(
			count: width * width * width * 2, goals: goals, moves: Cube444Move.pairing.map(\.id), turn: turn
		)
	}

	private func combine(_ a: Int, _ b: Int, _ c: Int, _ mismatch: Int) -> Int {
		((up.index[a] * width + front.index[b]) * width + right.index[c]) * 2 + mismatch
	}

	func state(_ centers: [Int], mismatch: Int) -> Int {
		let swapped = Combinatorics.parity(of: [centers[0] % 3, centers[16] % 3, centers[8] % 3])
		let bits = mask(centers) { $0 < 3 }
		return combine(bits & 255, (bits >> 8) & 255, (bits >> 16) ^ (swapped * 255), mismatch ^ swapped)
	}

	func turn(_ state: Int, _ id: Int) -> Int {
		let groups = state >> 1
		let a = up.turn(groups / (width * width), id)
		let b = front.turn(groups / width % width, id)
		let c = right.turn(groups % width, id)
		let mismatch = (state & 1) ^ (Cube444Move.all[id].wide ? 1 : 0)
		return ((a * width + b) * width + c) * 2 + mismatch
	}
}
