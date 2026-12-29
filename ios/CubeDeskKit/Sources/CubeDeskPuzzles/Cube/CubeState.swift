public struct CubeState: Hashable, Sendable {
	public private(set) var cornerPermutation: SIMD8<UInt8>
	public private(set) var cornerOrientation: SIMD8<UInt8>
	public private(set) var edgePermutation: SIMD16<UInt8>
	public private(set) var edgeOrientation: SIMD16<UInt8>

	public static let solved = CubeState(
		cornerPermutation: [0, 1, 2, 3, 4, 5, 6, 7],
		cornerOrientation: .zero,
		edgePermutation: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
		edgeOrientation: .zero
	)

	private init(
		cornerPermutation: SIMD8<UInt8>,
		cornerOrientation: SIMD8<UInt8>,
		edgePermutation: SIMD16<UInt8>,
		edgeOrientation: SIMD16<UInt8>
	) {
		self.cornerPermutation = cornerPermutation
		self.cornerOrientation = cornerOrientation
		self.edgePermutation = edgePermutation
		self.edgeOrientation = edgeOrientation
	}

	public init?(
		cornerPermutation: [Int],
		cornerOrientation: [Int],
		edgePermutation: [Int],
		edgeOrientation: [Int]
	) {
		guard
			cornerPermutation.sorted() == Array(0..<8),
			edgePermutation.sorted() == Array(0..<12),
			cornerOrientation.count == 8, cornerOrientation.allSatisfy({ (0..<3).contains($0) }),
			edgeOrientation.count == 12, edgeOrientation.allSatisfy({ (0..<2).contains($0) })
		else { return nil }

		self = .solved
		for index in 0..<8 {
			self.cornerPermutation[index] = UInt8(cornerPermutation[index])
			self.cornerOrientation[index] = UInt8(cornerOrientation[index])
		}
		for index in 0..<12 {
			self.edgePermutation[index] = UInt8(edgePermutation[index])
			self.edgeOrientation[index] = UInt8(edgeOrientation[index])
		}
	}

	public var isSolved: Bool { self == .solved }

	public mutating func apply(_ turn: CubeTurn) {
		for _ in 0..<turn.amount.rawValue {
			multiply(by: Self.quarterTurns[turn.face.rawValue])
		}
	}

	public mutating func apply(_ turns: some Sequence<CubeTurn>) {
		for turn in turns { apply(turn) }
	}

	public func applying(_ turns: some Sequence<CubeTurn>) -> CubeState {
		var state = self
		state.apply(turns)
		return state
	}

	private mutating func multiply(by other: CubeState) {
		let current = self
		for index in 0..<8 {
			let source = Int(other.cornerPermutation[index])
			cornerPermutation[index] = current.cornerPermutation[source]
			let twist = current.cornerOrientation[source] + other.cornerOrientation[index]
			cornerOrientation[index] = twist >= 3 ? twist - 3 : twist
		}
		for index in 0..<12 {
			let source = Int(other.edgePermutation[index])
			edgePermutation[index] = current.edgePermutation[source]
			edgeOrientation[index] = current.edgeOrientation[source] ^ other.edgeOrientation[index]
		}
	}

	private static let quarterTurns: [CubeState] = [
		CubeState(
			cornerPermutation: [3, 0, 1, 2, 4, 5, 6, 7],
			cornerOrientation: .zero,
			edgePermutation: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
			edgeOrientation: .zero
		),
		CubeState(
			cornerPermutation: [4, 1, 2, 0, 7, 5, 6, 3],
			cornerOrientation: [2, 0, 0, 1, 1, 0, 0, 2],
			edgePermutation: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0, 12, 13, 14, 15],
			edgeOrientation: .zero
		),
		CubeState(
			cornerPermutation: [1, 5, 2, 3, 0, 4, 6, 7],
			cornerOrientation: [1, 2, 0, 0, 2, 1, 0, 0],
			edgePermutation: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11, 12, 13, 14, 15],
			edgeOrientation: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0]
		),
		CubeState(
			cornerPermutation: [0, 1, 2, 3, 5, 6, 7, 4],
			cornerOrientation: .zero,
			edgePermutation: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11, 12, 13, 14, 15],
			edgeOrientation: .zero
		),
		CubeState(
			cornerPermutation: [0, 2, 6, 3, 4, 1, 5, 7],
			cornerOrientation: [0, 1, 2, 0, 0, 2, 1, 0],
			edgePermutation: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11, 12, 13, 14, 15],
			edgeOrientation: .zero
		),
		CubeState(
			cornerPermutation: [0, 1, 3, 7, 4, 5, 2, 6],
			cornerOrientation: [0, 0, 1, 2, 0, 0, 2, 1],
			edgePermutation: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7, 12, 13, 14, 15],
			edgeOrientation: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0]
		),
	]
}
