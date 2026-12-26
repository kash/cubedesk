import CubeDeskPuzzles
import simd

public enum CubeAxis: Int, Sendable {
	case x, y, z

	var vector: SIMD3<Float> {
		switch self {
		case .x: SIMD3(1, 0, 0)
		case .y: SIMD3(0, 1, 0)
		case .z: SIMD3(0, 0, 1)
		}
	}
}

public struct LayerTurn: Hashable, Sendable {
	public let axis: CubeAxis
	public let layers: ClosedRange<Int>
	public let quarterTurns: Int

	public init(axis: CubeAxis, layers: ClosedRange<Int>, quarterTurns: Int) {
		self.axis = axis
		self.layers = layers
		self.quarterTurns = quarterTurns
	}

	public init?(_ notation: some StringProtocol, size: Int) {
		var rest = Substring(notation)
		let digits = rest.prefix(while: \.isNumber)
		rest = rest.dropFirst(digits.count)
		guard var letter = rest.popFirst() else { return nil }

		var isWide = false
		if "urfdlb".contains(letter) {
			letter = Character(letter.uppercased())
			isWide = true
		}
		if rest.first == "w" {
			rest.removeFirst()
			isWide = true
		}

		let amount: Int
		switch rest {
		case "": amount = 1
		case "'", "’": amount = -1
		case "2", "2'", "2’": amount = 2
		default: return nil
		}

		let last = size - 1
		let depth = Int(digits) ?? (isWide ? 2 : 1)
		guard (1...size).contains(depth) else { return nil }
		let near = isWide ? 0...(depth - 1) : (depth - 1)...(depth - 1)
		let far = (last - near.upperBound)...(last - near.lowerBound)
		let middle = size > 2 ? 1...(size - 2) : 0...0

		switch letter {
		case "U": self.init(axis: .y, layers: far, quarterTurns: -amount)
		case "D": self.init(axis: .y, layers: near, quarterTurns: amount)
		case "R": self.init(axis: .x, layers: far, quarterTurns: -amount)
		case "L": self.init(axis: .x, layers: near, quarterTurns: amount)
		case "F": self.init(axis: .z, layers: far, quarterTurns: -amount)
		case "B": self.init(axis: .z, layers: near, quarterTurns: amount)
		case "M" where size > 2: self.init(axis: .x, layers: middle, quarterTurns: amount)
		case "E" where size > 2: self.init(axis: .y, layers: middle, quarterTurns: amount)
		case "S" where size > 2: self.init(axis: .z, layers: middle, quarterTurns: -amount)
		case "x": self.init(axis: .x, layers: 0...last, quarterTurns: -amount)
		case "y": self.init(axis: .y, layers: 0...last, quarterTurns: -amount)
		case "z": self.init(axis: .z, layers: 0...last, quarterTurns: -amount)
		default: return nil
		}
	}

	public init(_ turn: CubeTurn, size: Int) {
		let last = size - 1
		let amount = turn.amount == .counterclockwise ? -1 : turn.amount.rawValue
		switch turn.face {
		case .up: self.init(axis: .y, layers: last...last, quarterTurns: -amount)
		case .down: self.init(axis: .y, layers: 0...0, quarterTurns: amount)
		case .right: self.init(axis: .x, layers: last...last, quarterTurns: -amount)
		case .left: self.init(axis: .x, layers: 0...0, quarterTurns: amount)
		case .front: self.init(axis: .z, layers: last...last, quarterTurns: -amount)
		case .back: self.init(axis: .z, layers: 0...0, quarterTurns: amount)
		}
	}

	public var inverse: LayerTurn {
		LayerTurn(axis: axis, layers: layers, quarterTurns: -quarterTurns)
	}

	var rotation: simd_quatf {
		simd_quatf(angle: Float(quarterTurns) * .pi / 2, axis: axis.vector)
	}

	public static func sequence(_ notation: String, size: Int) -> [LayerTurn] {
		notation.split(whereSeparator: \.isWhitespace).compactMap { LayerTurn($0, size: size) }
	}

	func canRunAlongside(_ other: LayerTurn) -> Bool {
		axis == other.axis && !layers.overlaps(other.layers)
	}
}
