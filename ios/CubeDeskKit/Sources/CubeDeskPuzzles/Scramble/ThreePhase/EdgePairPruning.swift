import Dispatch

struct EdgePairPruning: Sendable {
	static let shared = EdgePairPruning()
	static let maximumDistance = 10
	private static let stateCount = 31_006_080
	private static let unset = 3
	private static let firstParallelDepth = 6
	private static let parallelChunkCount = 64
	private static let unsetWord: UInt32 = 0xffff_ffff

	private let words: LookupTable<UInt32>
	private let coordinates = EdgePairCoordinates.shared

	private init() {
		words = LookupTable(repeating: Self.unsetWord, count: Self.stateCount / 16)
		setRemainder(of: 0, to: 0)
		for depth in 0..<(Self.maximumDistance - 1) {
			expand(depth: depth)
		}
	}

	func distance(of state: Int) -> Int {
		var remainder = remainder(of: state)
		guard remainder != Self.unset else {
			return Self.maximumDistance
		}

		return withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 12) { buffer in
			guard let edges = buffer.baseAddress else {
				return 0
			}
			var state = state
			var distance = 0
			while state != 0 {
				remainder = (remainder + 2) % 3
				coordinates.load(state, into: edges)
				let closer = WideMoves.phaseThree.indices.lazy
					.map { coordinates.state(of: edges, after: $0).state }
					.first { self.remainder(of: $0) == remainder }
				guard let closer else {
					return distance
				}
				state = closer
				distance += 1
			}
			return distance
		}
	}

	@inline(__always)
	func distance(of state: Int, near previous: Int) -> Int {
		let remainder = remainder(of: state)
		if remainder == Self.unset {
			return Self.maximumDistance
		}
		return previous - 1 + (remainder - previous + 16) % 3
	}

	@inline(__always)
	private func remainder(of state: Int) -> Int {
		Int(words.base[state >> 4] >> UInt32((state & 15) << 1) & 3)
	}

	@inline(__always)
	private func setRemainder(of state: Int, to remainder: Int) {
		words.base[state >> 4] ^= UInt32(Self.unset ^ remainder) << UInt32((state & 15) << 1)
	}

	private func expand(depth: Int) {
		let next = LockedStates()
		let chunkCount = depth < Self.firstParallelDepth ? 1 : Self.parallelChunkCount
		let chunkSize = words.count / chunkCount
		DispatchQueue.concurrentPerform(iterations: chunkCount) { chunk in
			let start = chunk * chunkSize
			let end = chunk == chunkCount - 1 ? words.count : start + chunkSize
			next.append(neighbors(ofWords: start..<end, depth: depth))
		}
		for states in next.chunks {
			for state in states where remainder(of: Int(state)) == Self.unset {
				setRemainder(of: Int(state), to: (depth + 1) % 3)
			}
		}
	}

	private func neighbors(ofWords range: Range<Int>, depth: Int) -> [UInt32] {
		withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 36) { buffer in
			var neighbors: [UInt32] = []
			guard let edges = buffer.baseAddress else {
				return neighbors
			}
			for word in range where words.base[word] != Self.unsetWord {
				for state in (word << 4)..<(word << 4 + 16) where remainder(of: state) == depth % 3 {
					coordinates.load(state, into: edges)
					appendNeighbors(of: edges, to: &neighbors)
				}
			}
			return neighbors
		}
	}

	@inline(__always)
	private func appendNeighbors(of edges: UnsafeMutablePointer<UInt8>, to neighbors: inout [UInt32]) {
		for move in WideMoves.phaseThree.indices {
			let next = coordinates.state(of: edges, after: move)
			guard remainder(of: next.state) == Self.unset else {
				continue
			}
			neighbors.append(UInt32(next.state))

			let prefixClass = next.state / EdgePairCoordinates.suffixCount
			if coordinates.selfRotations[prefixClass] != 1 {
				let transform = move << 3 | next.rotation
				appendTwins(of: edges, transform: transform, prefixClass: prefixClass, to: &neighbors)
			}
		}
	}

	private func appendTwins(
		of edges: UnsafeMutablePointer<UInt8>,
		transform: Int,
		prefixClass: Int,
		to neighbors: inout [UInt32]
	) {
		let transforms = EdgePairTransforms.shared
		let turned = edges + 12
		let twin = edges + 24
		transforms.apply(transform, to: edges, into: turned)
		for symmetry in 1..<8 where coordinates.selfRotations[prefixClass] >> symmetry & 1 == 1 {
			transforms.apply(EdgePairTransforms.identityMove << 3 | symmetry, to: turned, into: twin)
			let suffix = coordinates.suffix(of: twin, prefixClass: prefixClass)
			neighbors.append(UInt32(prefixClass * EdgePairCoordinates.suffixCount + suffix))
		}
	}
}
