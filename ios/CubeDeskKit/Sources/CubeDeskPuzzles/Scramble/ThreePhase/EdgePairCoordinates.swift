struct EdgePairCoordinates: Sendable {
	static let shared = EdgePairCoordinates()
	static let suffixCount = 20160
	private static let prefixCount = 11880
	private static let classCount = 1538
	private static let inverseRotations = [0, 1, 6, 3, 4, 5, 2, 7]
	private static let allRemaining: UInt64 = 0xba98_7654_3210
	private static let ones: UInt64 = 0x1111_1111_1110

	let representatives: LookupTable<UInt16>
	let selfRotations: LookupTable<UInt8>
	private let classes: LookupTable<UInt16>
	private let remainingAfterPrefix: LookupTable<UInt64>
	private let transforms = EdgePairTransforms.shared

	private init() {
		representatives = LookupTable(count: Self.classCount)
		selfRotations = LookupTable(count: Self.classCount)
		classes = LookupTable(repeating: .max, count: Self.prefixCount)
		remainingAfterPrefix = LookupTable(count: Self.classCount)

		let rotated = UnsafeMutablePointer<UInt8>.allocate(capacity: 12)
		defer {
			rotated.deallocate()
		}
		var count = 0
		for prefix in 0..<Self.prefixCount where classes[prefix] == Int(UInt16.max) {
			let edges = Self.edges(prefix: prefix, suffix: 0)
			var remaining = Self.allRemaining
			_ = Self.rank(edges, 0..<4, from: 0, remaining: &remaining)
			representatives[count] = prefix
			remainingAfterPrefix.base[count] = remaining

			for rotation in 0..<8 {
				transforms.apply(EdgePairTransforms.identityMove << 3 | rotation, to: edges, into: rotated)
				var rotatedRemaining = Self.allRemaining
				let image = Self.rank(rotated, 0..<4, from: 0, remaining: &rotatedRemaining)
				if image == prefix {
					selfRotations[count] |= 1 << rotation
				}
				classes[image] = count << 3 | Self.inverseRotations[rotation]
			}
			count += 1
		}
	}

	@inline(__always)
	func state(of edges: UnsafePointer<UInt8>, after move: Int) -> (state: Int, rotation: Int) {
		let positions = transforms.positions.base
		let labels = transforms.labels.base
		let prefixRow = (move << 3) * 12
		var remaining = Self.allRemaining
		var prefix = 0
		for index in 0..<4 {
			let label = labels[prefixRow + Int(edges[Int(positions[prefixRow + index])])]
			prefix = prefix * (12 - index) + Self.takeRank(of: label, from: &remaining)
		}

		let prefixClass = classes[prefix]
		let rotation = prefixClass & 7
		let row = (move << 3 | rotation) * 12
		var state = prefixClass >> 3
		remaining = remainingAfterPrefix.base[state]
		for index in 4..<10 {
			let label = labels[row + Int(edges[Int(positions[row + index])])]
			state = state * (12 - index) + Self.takeRank(of: label, from: &remaining)
		}
		return (state, rotation)
	}

	@inline(__always)
	func suffix(of edges: UnsafePointer<UInt8>, prefixClass: Int) -> Int {
		var remaining = remainingAfterPrefix.base[prefixClass]
		return Self.rank(edges, 4..<10, from: 0, remaining: &remaining)
	}

	@inline(__always)
	func load(_ state: Int, into edges: UnsafeMutablePointer<UInt8>) {
		Self.load(
			prefix: representatives[state / Self.suffixCount],
			suffix: state % Self.suffixCount,
			into: edges
		)
	}

	private static func edges(prefix: Int, suffix: Int) -> [UInt8] {
		[UInt8](unsafeUninitializedCapacity: 12) { buffer, count in
			if let base = buffer.baseAddress {
				load(prefix: prefix, suffix: suffix, into: base)
			}
			count = 12
		}
	}

	@inline(__always)
	private static func load(prefix: Int, suffix: Int, into edges: UnsafeMutablePointer<UInt8>) {
		var ranks = prefix * suffixCount + suffix
		var digits: UInt64 = 0
		for index in stride(from: 9, through: 0, by: -1) {
			digits = digits << 4 | UInt64(ranks % (12 - index))
			ranks /= 12 - index
		}

		var remaining = allRemaining
		var parity: UInt64 = 0
		for index in 0..<10 {
			let digit = digits & 0xf
			digits >>= 4
			parity ^= digit
			let shift = digit * 4
			edges[index] = UInt8(remaining >> shift & 0xf)
			let below = (UInt64(1) << shift) - 1
			remaining = remaining & below | remaining >> 4 & ~below
		}
		let isOdd = parity & 1 == 1
		edges[isOdd ? 11 : 10] = UInt8(remaining & 0xf)
		edges[isOdd ? 10 : 11] = UInt8(remaining >> 4 & 0xf)
	}

	@inline(__always)
	private static func rank(
		_ edges: UnsafePointer<UInt8>,
		_ range: Range<Int>,
		from start: Int,
		remaining: inout UInt64
	) -> Int {
		range.reduce(start) { $0 * (12 - $1) + takeRank(of: edges[$1], from: &remaining) }
	}

	@inline(__always)
	private static func takeRank(of label: UInt8, from remaining: inout UInt64) -> Int {
		let shift = UInt64(label) * 4
		let rank = Int(remaining &>> shift & 0xf)
		remaining = remaining &- ones &<< shift
		return rank
	}
}
